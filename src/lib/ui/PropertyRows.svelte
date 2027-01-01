<script lang="ts">
  import type { Properties } from "$lib/core/frontmatter";
  import { canRenameProperty, type Project } from "$lib/core/project";
  import { inOrder, KIND_ICONS, mergeOrder, propertyDef, withDef, type PropertyDef } from "$lib/core/properties";
  import { dotLegend, dotProperty, treeMarks, type DotValue } from "$lib/core/statistics";
  import type { MessageKey } from "$lib/i18n";
  import { t } from "$lib/state.svelte";
  import { failure } from "./errors";
  import PropertyDefEditor from "./PropertyDefEditor.svelte";
  import PropertyField from "./PropertyField.svelte";

  // The properties of a scene, a chapter or a note, each with the sign of its kind before
  // its name: a click on the sign opens its definition, its name and the colours of the dot.
  interface Props {
    project: Project;
    entries: [string, unknown][];
    /** Properties the note does not have but every scene is offered: shown empty, written when filled. */
    offered?: string[];
    /** The note the properties belong to, for links. */
    from: string;
    onUpdate: (changes: Properties) => Promise<void>;
    onChanged: () => Promise<void>;
    onError: (message: string) => void;
    /** The rows are being put in order instead of filled in. */
    sorting?: boolean;
    onSorted?: () => void;
  }
  let p: Props = $props();

  /** The property whose definition is open. */
  let defining = $state<string | null>(null);
  let legend = $state<DotValue[] | null>(null);

  // Another note shows its own properties, with no definition open.
  $effect(() => {
    void p.from;
    defining = null;
  });

  const isDot = (key: string) => dotProperty(p.project.settings).name.toLowerCase() === key.toLowerCase();

  // The dot's colours are read when its property's definition opens, and again after a change.
  $effect(() => {
    const key = defining;
    void p.project.settings;
    legend = null;
    if (!key || !isDot(key)) return;
    void p.project.index().then((index) => {
      if (defining !== key) return;
      legend = dotLegend(p.project.manuscript, treeMarks(p.project.manuscript, index, p.project.settings, () => 0), p.project.settings);
    });
  });

  async function save(settings: typeof p.project.settings) {
    try {
      await p.project.saveSettings(settings);
      await p.onChanged();
    } catch (e) {
      p.onError(failure(e));
    }
  }

  const define = (key: string, def: PropertyDef | null) => save({ ...p.project.settings, properties: withDef(p.project.settings.properties, key, def) });

  function color(key: string, value: string, hex: string) {
    const settings = p.project.settings;
    const name = dotProperty(settings).name;
    const own = { ...(settings.tree.colors[name] ?? {}) };
    if (hex) own[value.toLowerCase()] = hex;
    else delete own[value.toLowerCase()];
    const colors = { ...settings.tree.colors };
    if (Object.keys(own).length) colors[name] = own;
    else delete colors[name];
    if (legend) legend = legend.map((item) => (item.value === value ? { ...item, color: hex } : item));
    void save({ ...settings, tree: { ...settings.tree, colors } });
  }

  async function rename(key: string, to: string) {
    try {
      const { skipped } = await p.project.renameProperty(key, to);
      defining = to;
      await p.onChanged();
      if (skipped.length) p.onError(t("property.renameSkipped", { n: skipped.length, name: to }));
    } catch (e) {
      p.onError(failure(e));
    }
  }

  /** The order as just changed here: the project's settings are not followed on their own. */
  let order = $state.raw<string[] | null>(null);
  const all = $derived([...p.entries.map(([k, v]) => ({ key: k, value: v, offered: false })), ...(p.offered ?? []).map((k) => ({ key: k, value: "" as unknown, offered: true }))]);
  const rows = $derived(inOrder(all, (r) => r.key, order ?? p.project.settings.property_order));

  async function reorder(next: string[]) {
    order = next;
    await save({ ...p.project.settings, property_order: next });
    order = null;
  }
  function move(from: number, to: number) {
    const names = rows.map((r) => r.key);
    if (from < 0 || to < 0 || from === to || to >= names.length) return;
    names.splice(to, 0, ...names.splice(from, 1));
    void reorder(mergeOrder(p.project.settings.property_order, names));
  }
  const alphabetical = () => void reorder(mergeOrder(p.project.settings.property_order, rows.map((r) => r.key).sort((a, b) => a.localeCompare(b))));
  let dragging = $state(-1);
  let over = $state(-1);

  /** With many properties, a field finds one by its name. */
  const MANY = 8;
  let wanted = $state("");
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = $derived(wanted.trim() && rows.length > MANY ? rows.filter((r) => plain(r.key).includes(plain(wanted.trim()))) : rows);
</script>

{#if p.sorting}
  <p class="hint">{t("property.sortHint")}</p>
  <ol class="sort">
    {#each rows as row, i (row.key)}
      <li
        draggable="true"
        class:over={over === i && dragging !== i}
        ondragstart={(e) => {
          dragging = i;
          e.dataTransfer?.setData("text/plain", row.key);
        }}
        ondragover={(e) => {
          if (dragging < 0) return;
          e.preventDefault();
          over = i;
        }}
        ondrop={(e) => {
          e.preventDefault();
          move(dragging, i);
          dragging = over = -1;
        }}
        ondragend={() => (dragging = over = -1)}
      >
        <span class="grip" aria-hidden="true">⠿</span>
        <span class="name">{row.key}</span>
        <button type="button" disabled={i === 0} aria-label={t("property.up", { name: row.key })} onclick={() => move(i, i - 1)}>↑</button>
        <button type="button" disabled={i === rows.length - 1} aria-label={t("property.down", { name: row.key })} onclick={() => move(i, i + 1)}>↓</button>
      </li>
    {/each}
  </ol>
  <div class="sort-actions">
    <button type="button" onclick={alphabetical}>{t("property.sortAlpha")}</button>
    {#if (order ?? p.project.settings.property_order).length}<button type="button" onclick={() => void reorder([])}>{t("property.sortReset")}</button>{/if}
    <button type="button" class="primary" onclick={() => p.onSorted?.()}>{t("property.sortDone")}</button>
  </div>
{:else}
{#if rows.length > MANY}
  <input class="find" type="search" bind:value={wanted} placeholder={t("property.filter")} aria-label={t("property.filter")} />
  {#if !shown.length}<p class="hint">{t("property.filterNone")}</p>{/if}
{/if}
<dl>
  {#each shown as row (row.key)}
    {@const def = propertyDef(p.project.settings.properties, row.key)}
    {@const kind = def ? t(`property.kind.${def.kind}` as MessageKey) : t("property.free")}
    <div class="prop" class:offered={row.offered}>
      <dt>
        <button
          class="kind"
          aria-expanded={defining === row.key}
          aria-label={t("property.defineLabel", { name: row.key })}
          data-tip={t("property.defineTip", { kind })}
          onclick={() => (defining = defining === row.key ? null : row.key)}>{KIND_ICONS[def?.kind ?? ""]}</button
        >
        <span class="name">{row.key}</span>
        {#if row.offered}<span class="every" title={t("property.offeredTip")}>{t("property.offered")}</span>{/if}
      </dt>
      <dd>
        <PropertyField name={row.key} value={row.value} {def} from={p.from} onChange={(v) => void p.onUpdate({ [row.key]: v })} />
        {#if !row.offered}
          <button class="remove" aria-label={t("panel.remove", { name: row.key })} title={t("panel.remove", { name: row.key })} onclick={() => void p.onUpdate({ [row.key]: undefined })}>×</button>
        {/if}
      </dd>
      {#if defining === row.key}
        <PropertyDefEditor
          name={row.key}
          {def}
          types={p.project.settings.types}
          onSave={(d) => void define(row.key, d)}
          onRename={canRenameProperty(p.project.settings, row.key) ? (to) => rename(row.key, to) : undefined}
          legend={isDot(row.key) ? (legend ?? []) : undefined}
          onColor={(value, hex) => color(row.key, value, hex)}
        />
      {/if}
    </div>
  {/each}
</dl>
{/if}

<style>
  .hint {
    margin: 0 0 8px;
    font-size: 12px;
    color: var(--text-muted);
  }
  .find {
    width: 100%;
    margin-bottom: 10px;
  }
  .sort {
    list-style: none;
    margin: 0 0 10px;
    padding: 0;
  }
  .sort li {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 0;
    font-size: 13px;
    cursor: grab;
    border-top: 2px solid transparent;
  }
  .sort li.over {
    border-top-color: var(--accent);
  }
  .sort .name {
    flex: 1;
  }
  .sort button {
    padding: 1px 8px;
  }
  .grip {
    color: var(--text-muted);
  }
  .sort-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  dl {
    margin: 0;
  }
  .prop {
    margin-bottom: 8px;
  }
  dt {
    font-size: 12px;
    color: var(--text-muted);
    margin-bottom: 2px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* The sign of the kind is a button: it looks like one, so it is found. */
  .kind {
    flex: none;
    width: 20px;
    height: 20px;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 4px;
    background: var(--bg-panel);
    font-size: 11px;
    line-height: 18px;
    color: var(--accent, var(--text));
  }
  .kind:hover,
  .kind[aria-expanded="true"] {
    background: var(--bg-active);
    border-color: var(--accent, var(--text-muted));
    color: var(--text);
  }
  .every {
    margin-left: auto;
    font-size: 10px;
    padding: 0 5px;
    border: 1px dashed var(--border);
    border-radius: 8px;
  }
  .offered dd {
    opacity: 0.85;
  }
  dd {
    margin: 0;
    display: flex;
    align-items: flex-start;
    gap: 4px;
  }
  .remove {
    border: none;
    padding: 0 6px;
    color: var(--text-muted);
  }
</style>
