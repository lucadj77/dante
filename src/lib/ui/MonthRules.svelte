<script lang="ts">
  import type { CalendarEra, CalendarMonth, MonthRule } from "$lib/core/calendar";
  import { t } from "$lib/state.svelte";

  // The years in which a month has other days: every so many years, or some years by name.

  interface Props {
    month: CalendarMonth;
    eras: CalendarEra[];
    onChange: (rules: MonthRule[]) => void;
  }
  let p: Props = $props();
  const rules = $derived(p.month.rules ?? []);
  const change = (i: number, patch: Partial<MonthRule>) => p.onChange(rules.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const whole = (text: string, min: number, max: number, usual: number) => {
    const n = Math.round(Number(text));
    return text.trim() && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : usual;
  };
  const example = $derived(p.eras.length ? `412 ${p.eras[p.eras.length - 1].name}, 415 ${p.eras[p.eras.length - 1].name}` : "412, 415, 431");
  /** A rule by named years has none yet: it is kept here until it does, as the file would drop it. */
  let naming = $state<Record<number, boolean>>({});
  const named = (r: MonthRule, i: number) => r.years.length > 0 || !!naming[i];
</script>

<div class="rules">
  {#each rules as r, i (i)}
    <div class="rule" role="group" aria-label={t("calendar.rule", { n: i + 1, name: p.month.name })}>
      <label
        ><input type="number" min="0" max="999" value={r.days} onchange={(e) => change(i, { days: whole(e.currentTarget.value, 0, 999, r.days) })} />
        {t("calendar.days")}</label
      >
      <select
        aria-label={t("calendar.ruleWhen")}
        value={named(r, i) ? "years" : "every"}
        onchange={(e) => {
          naming[i] = e.currentTarget.value === "years";
          if (!naming[i]) change(i, { years: [], every: r.every || 4, from: r.from || 4 });
        }}
      >
        <option value="every">{t("calendar.ruleEvery")}</option>
        <option value="years">{t("calendar.ruleYears")}</option>
      </select>
      {#if named(r, i)}
        <input
          class="years"
          aria-label={t("calendar.ruleYears")}
          placeholder={example}
          value={r.years.join(", ")}
          onchange={(e) => {
            const years = e.currentTarget.value.split(",").map((y) => y.trim()).filter(Boolean);
            if (years.length) change(i, { years });
          }}
        />
      {:else}
        <label
          ><input type="number" min="1" max="1000" aria-label={t("calendar.ruleEveryLabel")} value={r.every} onchange={(e) => change(i, { every: whole(e.currentTarget.value, 1, 1000, r.every) })} />
          {t("calendar.ruleFrom")}</label
        >
        <input type="number" aria-label={t("calendar.ruleFromLabel")} value={r.from} onchange={(e) => change(i, { from: whole(e.currentTarget.value, -9999999, 9999999, r.from) })} />
      {/if}
      <button type="button" aria-label={t("calendar.ruleRemove", { n: i + 1 })} onclick={() => ((naming = {}), p.onChange(rules.filter((_, j) => j !== i)))}>×</button>
    </div>
  {/each}
  <button type="button" onclick={() => p.onChange([...rules, { days: p.month.days + 1, every: 4, from: 4, years: [] }])}>+ {t("calendar.ruleAdd")}</button>
  <p>{t("calendar.ruleHint")}</p>
</div>

<style>
  .rules {
    flex-basis: 100%;
    display: grid;
    gap: 6px;
    justify-items: start;
    margin: 2px 0 8px;
    padding: 8px 10px;
    border-left: 2px solid var(--accent);
    font-size: 13px;
  }
  .rule {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  input[type="number"] {
    width: 4.4em;
  }
  .years {
    width: 14em;
  }
  p {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }
</style>
