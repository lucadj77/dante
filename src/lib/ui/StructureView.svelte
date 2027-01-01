<script lang="ts">
  import { writeProperties } from "$lib/core/frontmatter";
  import { momentProperty, momentRows, momentsOf, outlineOf, type MomentRow, type OutlineId } from "$lib/core/moments";
  import type { NoteIndex } from "$lib/core/notes";
  import type { Project } from "$lib/core/project";
  import { propertyDef } from "$lib/core/properties";
  import { manuscriptStats } from "$lib/core/statistics";
  import { viewRoot, type ViewSpec } from "$lib/core/views";
  import { num, t } from "$lib/state.svelte";
  import { navigator } from "./navigation";
  import OutlinePicker from "./OutlinePicker.svelte";
  import OutlineRemove from "./OutlineRemove.svelte";

  // The moments of the story against the scenes: which are there and where they fall, which
  // are missing. A scene is given to a moment here or from its properties.

  interface Props {
    spec: ViewSpec;
    project: Project;
    index: NoteIndex;
    onError: (e: unknown) => void;
    onReload: () => Promise<void>;
    save: (changes: Partial<ViewSpec>) => Promise<void>;
  }
  let p: Props = $props();
  const nav = navigator();

  const property = $derived(p.spec.group_by || momentProperty(p.project.settings.language));
  const def = $derived.by(() => {
    // The project is not followed on its own: its settings are read again with the notes.
    void p.index;
    return propertyDef(p.project.settings.properties, property);
  });
  const stats = $derived(manuscriptStats(viewRoot(p.spec, p.project.manuscript), p.index, p.project.settings));
  const rows = $derived(def?.values.length ? momentRows(stats, p.index, p.project.settings, property) : []);
  const covered = $derived(rows.filter((r) => r.scenes.length).length);
  const outline = $derived(def ? outlineOf(def.values, p.project.settings.language) : null);
  let changing = $state(false);
  let busy = $state(false);
  let removing = $state(false);

  async function use(id: OutlineId) {
    busy = true;
    try {
      const name = await p.project.useOutline(id);
      if (p.spec.group_by !== name) await p.save({ group_by: name });
      changing = false;
      await p.onReload();
    } catch (e) {
      p.onError(e);
    } finally {
      busy = false;
    }
  }

  /** Gives a scene to a moment, or takes it away. */
  async function set(path: string, moment: string, on: boolean) {
    try {
      const properties = p.index.notes.get(path)?.properties ?? {};
      const key = Object.keys(properties).find((k) => k.toLowerCase() === property.toLowerCase()) ?? property;
      const others = momentsOf(properties, property).filter((m) => m.toLowerCase() !== moment.toLowerCase());
      const next = on ? [...others, moment] : others;
      await p.project.writeNote(path, writeProperties(await p.project.fs.readText(path), { [key]: next.length ? next : undefined }));
      await p.onReload();
    } catch (e) {
      p.onError(e);
    }
  }
  const place = (r: MomentRow) => (r.from === null ? "" : r.from === r.to ? `${r.from}%` : `${r.from}–${r.to}%`);
</script>

{#if !rows.length || changing}
  <div class="intro">
    <p>{t("outline.hint", { name: property })}</p>
    <OutlinePicker language={p.project.settings.language} current={outline} {busy} onUse={use} />
    {#if changing}<button type="button" onclick={() => (changing = false)}>{t("outline.cancel")}</button>{/if}
  </div>
{:else}
  <p class="summary">
    {outline ? `${t(`outline.${outline}`)} · ` : ""}{t("outline.covered", { n: num(covered), total: num(rows.length) })}
    <button type="button" class="link" onclick={() => (changing = true)}>{t("outline.change")}</button>
    <button type="button" class="link" onclick={() => (removing = true)}>{t("outline.drop")}</button>
  </p>
  <ol class="moments">
    {#each rows as r (r.name)}
      <li class:missing={!r.scenes.length} aria-label={r.name}>
        <div class="what">
          <strong>{r.name}</strong>
          {#if r.about}<span class="about">{r.about}</span>{/if}
        </div>
        <div class="where">
          <!-- The novel from first to last page: the usual place, and where the scenes fall. -->
          <div class="track" aria-hidden="true">
            {#if r.from !== null}<i class="usual" style:left="{r.from}%" style:width="{Math.max(1, r.to! - r.from)}%"></i>{/if}
            {#each r.scenes as s (s.path)}<i class="scene" class:off={!!r.off} style:left="{s.at}%"></i>{/each}
          </div>
          <span class="percent">
            {#if place(r)}{t("outline.usual", { at: place(r) })}{/if}
            {#if r.scenes.length}<b class:off={!!r.off}>{t("outline.here", { at: num(Math.round(r.scenes[0].at)) + "%" })}{r.off ? ` · ${t(`outline.${r.off}`)}` : ""}</b>{/if}
          </span>
        </div>
        <div class="scenes">
          {#each r.scenes as s (s.path)}
            <span class="chip"
              ><button type="button" class="link" onclick={(e) => nav?.open(s.path, e.altKey)}>{s.title}</button><button
                type="button"
                class="x"
                aria-label={t("outline.remove", { scene: s.title, moment: r.name })}
                onclick={() => set(s.path, r.name, false)}>×</button
              ></span
            >
          {/each}
          <select
            aria-label={t("outline.assign", { moment: r.name })}
            value=""
            onchange={(e) => {
              const path = e.currentTarget.value;
              e.currentTarget.value = "";
              if (path) void set(path, r.name, true);
            }}
          >
            <option value="">{r.scenes.length ? "+" : t("outline.missing")}</option>
            {#each stats.scenes.filter((s) => !r.scenes.some((x) => x.path === s.path)) as s (s.path)}<option value={s.path}>{s.title}</option>{/each}
          </select>
        </div>
      </li>
    {/each}
  </ol>
{/if}

{#if removing}
  <OutlineRemove project={p.project} onDone={p.onReload} onClose={() => (removing = false)} />
{/if}

<style>
  .intro {
    max-width: 620px;
    display: grid;
    gap: 10px;
    justify-items: start;
  }
  .intro p,
  .summary {
    color: var(--text-muted);
    margin: 0 0 8px;
  }
  .moments {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: minmax(180px, 1.2fr) minmax(160px, 1fr) minmax(160px, 1fr);
    gap: 4px 20px;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }
  .what {
    display: grid;
    gap: 2px;
  }
  .about,
  .percent {
    font-size: 12px;
    color: var(--text-muted);
  }
  .missing strong {
    color: var(--text-muted);
    font-weight: 500;
  }
  .where {
    display: grid;
    gap: 4px;
  }
  .track {
    position: relative;
    height: 10px;
    border-radius: 5px;
    background: var(--bg-active);
  }
  .usual {
    position: absolute;
    top: 0;
    bottom: 0;
    min-width: 6px;
    border-radius: 5px;
    background: rgba(47, 95, 158, 0.35);
    background: color-mix(in srgb, var(--accent) 35%, transparent);
  }
  .scene {
    position: absolute;
    top: -2px;
    width: 14px;
    height: 14px;
    margin-left: -7px;
    border-radius: 7px;
    background: var(--accent);
    border: 2px solid var(--bg);
  }
  .scene.off {
    background: var(--danger);
  }
  .percent b {
    font-weight: 500;
    color: var(--text);
    margin-left: 6px;
  }
  .percent b.off {
    color: var(--danger);
  }
  .scenes {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    align-items: center;
    font-size: 13px;
  }
  .scenes select {
    max-width: 100%;
    font-size: 12px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px 4px 2px 8px;
    border: 1px solid var(--border);
    border-radius: 12px;
  }
  .link,
  .x {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
  }
  .link {
    color: var(--accent);
    text-align: left;
  }
  .summary .link {
    margin-left: 10px;
  }
  .x {
    padding: 0 4px;
    color: var(--text-muted);
  }
  @media (max-width: 800px) {
    li {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
