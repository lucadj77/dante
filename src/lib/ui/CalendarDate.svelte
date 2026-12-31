<script lang="ts">
  import { readDate, weekday, writeDate, type CalendarSettings } from "$lib/core/calendar";
  import { t } from "$lib/state.svelte";

  // A date of the novel's own calendar: day, month, year and era, each in its field. It is
  // saved as it reads ("3 Brumaio 412 TE") as soon as there is a year.

  interface Props {
    calendar: CalendarSettings;
    value: string;
    label: string;
    onChange: (value: string) => void;
  }
  let p: Props = $props();

  const lastEra = $derived(Math.max(0, p.calendar.eras.length - 1));
  let day = $state("");
  let month = $state(0);
  let year = $state("");
  let era = $state(0);
  // The fields follow the stored date whenever it changes outside.
  $effect(() => {
    const date = p.value ? readDate(p.value, p.calendar) : null;
    day = date?.day ? String(date.day) : "";
    month = date?.month ?? 0;
    year = date ? String(date.year) : "";
    era = date?.era ?? lastEra;
  });

  const days = $derived(month ? (p.calendar.months[month - 1]?.days ?? 1) : 0);
  const current = $derived.by(() => {
    if (!year.trim() || !Number.isFinite(Number(year))) return null;
    return { era, year: Math.round(Number(year)), month, day: month ? Math.min(days, Math.max(0, Math.round(Number(day) || 0))) : 0 };
  });
  const dayName = $derived(current ? weekday(current, p.calendar) : "");

  function commit() {
    const text = current ? writeDate(current, p.calendar) : "";
    // A day or a month alone waits for the year.
    if (!current && (day || month) && !p.value) return;
    if (text !== p.value) p.onChange(text);
  }
  const enter = (e: KeyboardEvent) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur();
</script>

<div class="date" role="group" aria-label={p.label}>
  <input class="day" inputmode="numeric" aria-label={t("calendar.day")} placeholder={t("calendar.day")} disabled={!month} bind:value={day} onblur={commit} onkeydown={enter} />
  <select
    aria-label={t("calendar.month")}
    value={month}
    onchange={(e) => {
      month = Number(e.currentTarget.value);
      commit();
    }}
  >
    <option value={0}>{t("calendar.month")}</option>
    {#each p.calendar.months as m, i (i)}<option value={i + 1}>{m.name}</option>{/each}
  </select>
  <input class="year" inputmode="numeric" aria-label={t("calendar.year")} placeholder={t("calendar.year")} bind:value={year} onblur={commit} onkeydown={enter} />
  {#if p.calendar.eras.length}
    <select
      class="era"
      aria-label={t("calendar.era")}
      value={era}
      onchange={(e) => {
        era = Number(e.currentTarget.value);
        commit();
      }}
    >
      {#each p.calendar.eras as e, i (i)}<option value={i}>{e.name}</option>{/each}
    </select>
  {/if}
  {#if dayName}<span class="weekday">{dayName}</span>{/if}
</div>

<style>
  .date {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }
  input,
  select {
    min-width: 0;
  }
  .day {
    width: 3.6em;
  }
  .year {
    width: 4.4em;
  }
  select {
    flex: 1 1 5em;
  }
  .weekday {
    font-size: 12px;
    color: var(--text-muted);
  }
</style>
