<script lang="ts">
  import { addDays, startingCalendar, weekday, writeDate, type CalendarSettings } from "$lib/core/calendar";
  import { num, t } from "$lib/state.svelte";
  import MonthRules from "./MonthRules.svelte";
  import ChipsInput from "./ChipsInput.svelte";

  // The novel's own calendar: months with their lengths, days of the week, eras.

  interface Props {
    calendar: CalendarSettings;
    language: string;
    onChange: (calendar: CalendarSettings) => void;
  }
  let { calendar, language, onChange }: Props = $props();

  function toggle(on: boolean) {
    // The first time it starts from our months, to rename.
    if (on && !calendar.months.length) onChange(startingCalendar(language));
    else onChange({ ...calendar, enabled: on });
  }
  const months = (list: CalendarSettings["months"]) => onChange({ ...calendar, months: list });
  const eras = (list: CalendarSettings["eras"]) => onChange({ ...calendar, eras: list });
  /** The era's new name goes into the years that the months' rules name with it. */
  function renameEra(i: number, name: string) {
    const old = calendar.eras[i].name;
    if (!name || name === old) return;
    const rename = (y: string) => (y.toLowerCase().endsWith(` ${old.toLowerCase()}`) ? `${y.slice(0, -old.length)}${name}` : y);
    onChange({
      ...calendar,
      eras: calendar.eras.map((x, j) => (j === i ? { ...x, name } : x)),
      months: calendar.months.map((m) => (m.rules ? { ...m, rules: m.rules.map((r) => ({ ...r, years: r.years.map(rename) })) } : m)),
    });
  }
  /** The month whose rules are open. */
  let ruling = $state<number | null>(null);
  const swap = <T,>(list: T[], i: number) => list.map((x, j) => (j === i - 1 ? list[i] : j === i ? list[i - 1] : x));
  const total = $derived(calendar.months.reduce((n, m) => n + m.days, 0));
  /** Some dates written as Dante will write them. */
  const samples = $derived.by(() => {
    if (!calendar.months.length) return [];
    const era = Math.max(0, calendar.eras.length - 1);
    const first = { era, year: 412, month: 1, day: 1 };
    const noon = Math.floor(calendar.hours / 2) * calendar.minutes;
    return [0, 1, calendar.months[0].days, total - 1]
      .map((n, i) => {
        const date = addDays(first, n, calendar);
        return date && i === 1 ? { ...date, time: noon } : date;
      })
      .filter((d) => d !== null)
      .map((d) => ({ text: writeDate(d, calendar), day: weekday(d, calendar) }));
  });
  const whole = (text: string, min: number, max: number, usual: number) => {
    const n = Math.round(Number(text));
    return text.trim() && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : usual;
  };
</script>

<div class="fields">
  <label class="check"><input type="checkbox" checked={calendar.enabled} onchange={(e) => toggle(e.currentTarget.checked)} /> {t("calendar.enable")}</label>
  <p class="hint">{t("calendar.enableHint")}</p>
  {#if calendar.enabled}
    <h3>{t("calendar.months")}</h3>
    <p class="hint">{t("calendar.monthsHint", { n: calendar.months.length, days: num(total) })}</p>
    <ol class="rows">
      {#each calendar.months as m, i (i)}
        <li>
          <input value={m.name} aria-label={t("calendar.monthName", { n: i + 1 })} onchange={(e) => months(calendar.months.map((x, j) => (j === i ? { ...x, name: e.currentTarget.value.trim() || x.name } : x)))} />
          <input
            class="number"
            type="number"
            min="1"
            max="999"
            value={m.days}
            aria-label={t("calendar.monthDays", { name: m.name })}
            onchange={(e) => months(calendar.months.map((x, j) => (j === i ? { ...x, days: whole(e.currentTarget.value, 1, 999, x.days) } : x)))}
          />
          <span class="unit">{t("calendar.days")}</span>
          <button type="button" class="vary" aria-expanded={ruling === i} title={t("calendar.varyTip")} onclick={() => (ruling = ruling === i ? null : i)}>{m.rules?.length ? t("calendar.varies", { n: m.rules.length }) : t("calendar.vary")}</button>
          <button type="button" disabled={!i} aria-label={t("calendar.up", { name: m.name })} onclick={() => ((ruling = null), months(swap(calendar.months, i)))}>↑</button>
          <button type="button" disabled={calendar.months.length === 1} aria-label={t("calendar.remove", { name: m.name })} onclick={() => ((ruling = null), months(calendar.months.filter((_, j) => j !== i)))}>×</button>
          {#if ruling === i}
            <MonthRules month={m} eras={calendar.eras} onChange={(rules) => months(calendar.months.map((x, j) => (j === i ? { ...x, rules: rules.length ? rules : undefined } : x)))} />
          {/if}
        </li>
      {/each}
    </ol>
    <button type="button" onclick={() => months([...calendar.months, { name: t("calendar.newMonth", { n: calendar.months.length + 1 }), days: 30 }])}>+ {t("calendar.addMonth")}</button>

    <h3>{t("calendar.weekdays")}</h3>
    <p class="hint">{t("calendar.weekdaysHint")}</p>
    <ChipsInput values={calendar.weekdays} label={t("calendar.weekdays")} placeholder={t("calendar.addWeekday")} onChange={(weekdays) => onChange({ ...calendar, weekdays })} />

    <h3>{t("calendar.dayLength")}</h3>
    <p class="hint">{t("calendar.dayLengthHint")}</p>
    <div class="length">
      <label class="check"
        ><input class="number" type="number" min="1" max="99" value={calendar.hours} onchange={(e) => onChange({ ...calendar, hours: whole(e.currentTarget.value, 1, 99, 24) })} /> {t("calendar.hours")}</label
      >
      <label class="check"
        ><input class="number" type="number" min="1" max="999" value={calendar.minutes} onchange={(e) => onChange({ ...calendar, minutes: whole(e.currentTarget.value, 1, 999, 60) })} /> {t("calendar.minutes")}</label
      >
    </div>

    <h3>{t("calendar.eras")}</h3>
    <p class="hint">{t("calendar.erasHint")}</p>
    <ol class="rows">
      {#each calendar.eras as e, i (i)}
        <li>
          <input class="short" value={e.name} aria-label={t("calendar.eraName", { n: i + 1 })} onchange={(ev) => renameEra(i, ev.currentTarget.value.trim())} />
          <label class="check"
            ><input type="checkbox" checked={e.backwards} onchange={(ev) => eras(calendar.eras.map((x, j) => (j === i ? { ...x, backwards: ev.currentTarget.checked } : x)))} />
            {t("calendar.backwards")}</label
          >
          {#if i < calendar.eras.length - 1 && !(e.backwards && i === 0)}
            <label class="check"
              >{t("calendar.eraYears")}
              <input class="number" type="number" min="0" value={e.years || ""} onchange={(ev) => eras(calendar.eras.map((x, j) => (j === i ? { ...x, years: whole(ev.currentTarget.value, 0, 9999999, 0) } : x)))} /></label
            >
          {/if}
          <button type="button" disabled={!i} aria-label={t("calendar.up", { name: e.name })} onclick={() => eras(swap(calendar.eras, i))}>↑</button>
          <button type="button" aria-label={t("calendar.remove", { name: e.name })} onclick={() => eras(calendar.eras.filter((_, j) => j !== i))}>×</button>
        </li>
      {/each}
    </ol>
    <button type="button" onclick={() => eras([...calendar.eras, { name: t("calendar.newEra", { n: calendar.eras.length + 1 }), backwards: false, years: 0 }])}>+ {t("calendar.addEra")}</button>
  {/if}
</div>
{#if calendar.enabled && samples.length}
  <aside class="preview" aria-label={t("calendar.preview")}>
    <span class="caption">{t("calendar.preview")}</span>
    {#each samples as s, i (i)}
      <div class="sample">{s.text}{#if s.day}<span> · {s.day}</span>{/if}</div>
    {/each}
    <p class="hint">{t("calendar.previewHint")}</p>
  </aside>
{/if}

<style>
  .fields {
    grid-column: 1;
    min-width: 0;
  }
  .preview {
    grid-column: 2;
    display: grid;
    gap: 6px;
    justify-items: start;
  }
  .caption {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .sample {
    font-family: var(--editor-font);
  }
  .sample span,
  .hint,
  .unit {
    color: var(--text-muted);
    font-size: 12px;
  }
  .hint {
    margin: 0 0 12px;
  }
  h3 {
    font-size: 15px;
    margin: 20px 0 8px;
  }
  .rows {
    list-style: none;
    margin: 0 0 8px;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .rows li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .rows li > input:first-child {
    flex: 1;
    min-width: 120px;
    max-width: 260px;
  }
  .rows li > input.short {
    max-width: 120px;
  }
  .vary {
    font-size: 12px;
  }
  .vary[aria-expanded="true"] {
    background: var(--bg-active);
  }
  .length {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
  }
  .number {
    width: 5em;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }
  @media (max-width: 900px) {
    .preview {
      grid-column: 1;
    }
  }
</style>
