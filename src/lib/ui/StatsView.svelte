<script lang="ts" module>
  /** In a series, the book whose numbers are shown, kept while the app is open; "" for all. */
  const last = { book: "" };
</script>

<script lang="ts">
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import type { Project } from "$lib/core/project";
  import { booksOf, GOAL } from "$lib/core/manuscript";
  import { parseSettings, SETTINGS_FILE, type NovelSettings, type PageUnit } from "$lib/core/settings";
  import { dayKey, isWritingDay, netOf, readLogs, streak, wordsByDay, type WritingLog } from "$lib/core/sessions";
  import { frequentWords, goalProgress, lengthAnalysis, manuscriptStats, mentions, pageCount, type LengthLevel, type LengthUnit, type ManuscriptStats, type Mention, type WordCount } from "$lib/core/statistics";
  import { readingMinutes } from "$lib/core/stats";
  import { gamebookMarks, gamebookOf } from "$lib/core/gamebook/marks";
  import { styleReport, type Place, type StyleReport } from "$lib/core/style";
  import { DEADLINE, settingsOfBook } from "$lib/core/series";
  import { parseView } from "$lib/core/views";
  import { novelChecks, type Check, type CheckItem, type CheckKind, type DateSpan } from "$lib/core/checks";
  import { projectStatus } from "$lib/core/settings";
  import { showMatch } from "./find.svelte";
  import { app, num, saveAppSettings, t, tu } from "$lib/state.svelte";
  import { navigator } from "./navigation";
  import { flushSessions, writing } from "./sessions.svelte";

  interface Props {
    project: Project;
    rev: number;
    diskRev: number;
    onSaved: () => Promise<void>;
  }
  let p: Props = $props();
  const nav = navigator();

  let bookPath = $state(last.book);
  const books = $derived.by(() => {
    void p.rev;
    void p.diskRev;
    return booksOf(p.project.manuscript);
  });
  const book = $derived(books.find((b) => b.path === bookPath) ?? null);
  $effect(() => {
    last.book = bookPath;
  });
  /** The settings the numbers follow: the project's, or those of the book shown. */
  let own = $state.raw<NovelSettings | null>(null);

  let stats = $state.raw<ManuscriptStats | null>(null);
  let named = $state.raw<Mention[]>([]);
  let words = $state.raw<WordCount[]>([]);
  let logs = $state.raw<WritingLog[]>([]);
  let style = $state.raw<StyleReport | null>(null);
  let checks = $state.raw<Check[]>([]);
  let error = $state("");
  /** In a gamebook, the pages as the tree counts them: with each paragraph on a new page, if so set. */
  let gamePages = $state<number | null>(null);

  /** The starts and ends the novel's timelines go by. */
  async function spans() {
    const found: DateSpan[] = [];
    for (const path of p.project.views) {
      const view = parseView(await p.project.fs.readText(path).catch(() => ""));
      if (view.type === "timeline" && view.date && view.end && !found.some((s) => s.date === view.date && s.end === view.end)) found.push({ date: view.date, end: view.end });
    }
    return found;
  }

  $effect(() => {
    void p.rev;
    void p.diskRev;
    void writing.today;
    void writing.todayCharacters;
    const shown = book;
    void (async () => {
      try {
        await flushSessions();
        const index = await p.project.index();
        const settings = shown ? await settingsOfBook(p.project, shown) : null;
        if (book?.path !== shown?.path) return;
        own = settings;
        const language = (settings ?? p.project.settings).language;
        const s = manuscriptStats(shown ?? p.project.manuscript, index, p.project.settings);
        stats = s;
        named = mentions(s, index, p.project.settings);
        checks = novelChecks(s, index, p.project.settings, named, await spans());
        words = frequentWords(s.scenes.map((x) => x.text), language, 40);
        style = styleReport(s.scenes, language, { longSentence: p.project.settings.style.longSentence, window: p.project.settings.style.repetitionWindow });
        logs = await readLogs(p.project.fs);
        const game = gamebookOf(index, p.project.settings);
        gamePages = game ? gamebookMarks(game, p.project.settings).summary.pages : null;
      } catch (e) {
        error = failure(e);
      }
    })();
  });

  const n = num;

  // Goals, kept in dante.yaml for everyone working on the novel. A change writes only the
  // goal that changed, onto the settings as they are on disk now, so a goal a coauthor set
  // meanwhile is not overwritten with the value this window read when it opened.
  // svelte-ignore state_referenced_locally
  let goals = $state({ ...p.project.settings.goals, days: [...p.project.settings.goals.days] });
  let editingGoal = false;
  $effect(() => {
    void p.rev;
    void p.diskRev;
    if (editingGoal) return;
    const g = (own ?? p.project.settings).goals;
    goals = { ...g, days: [...g.days] };
  });

  type Goals = NovelSettings["goals"];
  async function saveGoal(key: Exclude<keyof Goals, "unit">) {
    error = "";
    const values: Omit<Goals, "unit"> = {
      words: Math.max(0, Math.round(Number(goals.words) || 0)),
      deadline: goals.deadline || "",
      daily: Math.max(0, Math.round(Number(goals.daily) || 0)),
      days: [...goals.days].sort(),
    };
    const value = values[key];
    try {
      const fs = p.project.fs;
      // The length and the date of a book are in the book's own note; how much to write a day is for the whole series.
      if (book && (key === "words" || key === "deadline")) {
        await p.project.setProperties(book.path, { [key === "words" ? GOAL : DEADLINE]: value || undefined });
        await p.onSaved();
        return;
      }
      const fresh = (await fs.exists(SETTINGS_FILE)) ? parseSettings(await fs.readText(SETTINGS_FILE)) : p.project.settings;
      await p.project.saveSettings({ ...fresh, goals: { ...fresh.goals, [key]: value } });
      await p.onSaved();
    } catch (e) {
      error = failure(e);
    }
  }

  /** A note after the goals were converted to the other unit; "" when there is none. */
  let converted = $state("");
  /** The goals of scenes and chapters still in the old unit, with what they would become. */
  let ownGoals = $state.raw<{ path: string; title: string; goal: number; to: number }[]>([]);
  let convertingOwn = $state(false);

  async function convertOwnGoals() {
    convertingOwn = true;
    error = "";
    try {
      await p.project.setPropertiesEach(ownGoals.map((g) => ({ path: g.path, changes: { [GOAL]: g.to } })));
      converted = t("statsView.ownGoalsDone", { n: ownGoals.length });
      ownGoals = [];
      await p.onSaved();
    } catch (e) {
      error = failure(e);
    } finally {
      convertingOwn = false;
    }
  }

  /**
   * Measures in words or in characters. The novel's and the daily goal are converted at the
   * manuscript's own characters per word, so they keep asking for the same amount of text.
   */
  async function setUnit(next: PageUnit) {
    error = "";
    converted = "";
    ownGoals = [];
    try {
      const fs = p.project.fs;
      const fresh = (await fs.exists(SETTINGS_FILE)) ? parseSettings(await fs.readText(SETTINGS_FILE)) : p.project.settings;
      if (fresh.goals.unit === next) return;
      // About six characters a word, spaces included, until the manuscript says otherwise.
      const ratio = stats && stats.words >= 200 ? stats.characters / stats.words : 6;
      const convert = (value: number, step: number) => {
        if (!value) return 0;
        const raw = next === "characters" ? value * ratio : value / ratio;
        return Math.max(step, Math.round(raw / step) * step);
      };
      const big = next === "characters" ? 1000 : 100;
      const small = next === "characters" ? 50 : 10;
      const g = fresh.goals;
      await p.project.saveSettings({ ...fresh, goals: { ...g, unit: next, words: convert(g.words, big), daily: convert(g.daily, small) } });
      const own = (await p.project.ownGoals()).map((item) => ({ ...item, to: convert(item.goal, small) }));
      const shown = ratio.toLocaleString(app.settings.language, { maximumFractionDigits: 1 });
      if (g.words || g.daily) converted = t("statsView.goalUnitConverted", { ratio: shown });
      else if (own.length) converted = t("statsView.goalUnitRatio", { ratio: shown });
      ownGoals = own;
      await p.onSaved();
    } catch (e) {
      error = failure(e);
    }
  }

  /** Monday to Sunday, 1 to 7, with their short names in the interface language. */
  const weekdays = $derived(
    [1, 2, 3, 4, 5, 6, 7].map((d) => ({ day: d, name: new Date(2024, 0, d).toLocaleDateString(app.settings.language, { weekday: "short" }) })),
  );
  function toggleDay(day: number) {
    goals.days = goals.days.includes(day) ? goals.days.filter((d) => d !== day) : [...goals.days, day];
    void saveGoal("days");
  }

  // The project's settings are not reactive: read them again whenever the numbers are.
  const goalsSet = $derived.by(() => {
    void stats;
    return (own ?? p.project.settings).goals;
  });
  /** What the goals and the writing log count: words, or characters with spaces included. */
  const goalUnit = $derived(goalsSet.unit);
  const written = $derived(stats ? (goalUnit === "characters" ? stats.characters : stats.words) : 0);
  const progress = $derived(stats ? goalProgress(written, goalsSet.words, goalsSet.deadline, new Date(), goalsSet.days) : null);
  const restDay = $derived(!isWritingDay(new Date(), goalsSet.days));
  const byDay = $derived(wordsByDay(logs, goalUnit));
  const user = $derived(app.settings.userName.trim());
  const mine = $derived(wordsByDay(logs.filter((l) => l.user === user), goalUnit));
  const today = dayKey(new Date());
  const days = $derived(streak(mine, goalsSet.daily, new Date(), goalsSet.days));

  /** The last 30 days, oldest first, with everyone's net words. */
  const recent = $derived.by(() => {
    const out: { key: string; label: string; words: number }[] = [];
    const d = new Date();
    d.setDate(d.getDate() - 29);
    for (let i = 0; i < 30; i++) {
      const key = dayKey(d);
      out.push({ key, label: d.toLocaleDateString(app.settings.language, { day: "numeric", month: "short" }), words: byDay.get(key) ?? 0 });
      d.setDate(d.getDate() + 1);
    }
    return out;
  });
  const chartMax = $derived(Math.max(1, p.project.settings.goals.daily, ...recent.map((r) => r.words)));
  let hovered = $state<number | null>(null);

  /** Each person's writing: today, the last seven days, and time spent. */
  const people = $derived.by(() => {
    const week = new Set(recent.slice(-7).map((r) => r.key));
    return logs
      .map((log) => {
        let last7 = 0;
        let minutes = 0;
        for (const [key, d] of Object.entries(log.days)) {
          if (week.has(key)) {
            last7 += netOf(d, goalUnit);
            minutes += d.minutes;
          }
        }
        const t0 = log.days[today];
        return { user: log.user || "–", today: t0 ? netOf(t0, goalUnit) : 0, last7, minutes };
      })
      .sort((a, b) => b.last7 - a.last7);
  });

  // Length of scenes, chapters or parts, in words or characters: a choice of this computer.
  const levels = $derived<LengthLevel[]>(["scene", ...(stats?.chapters.length ? ["chapter" as const] : []), ...(stats?.parts.length ? ["part" as const] : []), ...(!book && stats?.books.length ? ["book" as const] : [])]);
  const level = $derived(levels.includes(app.settings.statsLevel) ? app.settings.statsLevel : levels[levels.length - 1]);
  const unit = $derived(app.settings.statsUnit || goalUnit);
  const lengths = $derived(stats ? lengthAnalysis(stats, level, unit) : null);
  const longest = $derived(Math.max(1, lengths?.longest?.length ?? 0, ...(lengths?.rows ?? []).map((r) => r.length)));
  const levelName: Record<LengthLevel, "level.scene" | "level.chapter" | "level.part" | "level.book"> = { scene: "level.scene", chapter: "level.chapter", part: "level.part", book: "level.book" };
  const levelPlural: Record<LengthLevel, "statsView.scenes" | "statsView.chapters" | "statsView.parts" | "series.books"> = { scene: "statsView.scenes", chapter: "statsView.chapters", part: "statsView.parts", book: "series.books" };
  const setLength = (change: { statsUnit?: LengthUnit; statsLevel?: LengthLevel }) => saveAppSettings({ ...app.settings, ...change });
  const typeName = (id: string) => {
    const type = p.project.settings.types[id];
    return type ? `${type.icon} ${type.name}`.trim() : id;
  };
  const sceneTitle = (path: string) => stats?.scenes.find((s) => s.path === path)?.title ?? path;
  let showUnnamed = $state(false);

  /** What a check says about one of its items, beside the name that opens it. */
  function checkLine(kind: CheckKind, item: CheckItem): string {
    const v = item.values;
    if (kind === "open") return t("checks.open.line", { changes: n(Number(v.changes)), comments: n(Number(v.comments)) });
    if (kind === "length") {
      const chars = goalUnit === "characters";
      return tu(v.how === "long" ? "checks.length.long" : "checks.length.short", goalUnit, { n: n(Number(chars ? v.characters : v.words)), usual: n(Number(chars ? v.usualCharacters : v.usualWords)) });
    }
    if (kind === "spelling") return t("checks.spelling.line", { word: v.word, count: n(Number(v.count)), name: v.name, times: n(Number(v.times)) });
    if (kind === "vanished") return t("checks.vanished.line", { scenes: n(Number(v.scenes)), last: v.last, next: v.next });
    if (kind === "dates") return v.how === "ends" ? t("checks.dates.ends", { start: v.start, end: v.end }) : t("checks.dates.invalid", { name: v.name, date: v.date });
    if (kind === "backwards") return t("checks.backwards.line", { date: v.date, before: v.before, scene: v.scene });
    return "";
  }
  const checkTitle = (kind: CheckKind) => t(`checks.${kind}`, { name: projectStatus(p.project.settings).name });
  /** Opens what a check points at, with the word it is about found in the text. */
  function openCheck(item: CheckItem) {
    if (item.find) showMatch(item.path, { query: item.find, caseSensitive: true, wholeWord: true });
    nav?.open(item.path);
  }

  /** Opens the scene with the passage selected: a repetition with the word found, or a long sentence. */
  function openPlace(path: string, place: Place, word?: string) {
    showMatch(path, word ? { query: word, caseSensitive: false, wholeWord: true, place } : { query: place.word, caseSensitive: false, wholeWord: true, place, panel: false });
    nav?.open(path);
  }
</script>

<div class="stats">
  {#if error}<p class="error" role="alert"><ErrorText text={error} /></p>{/if}
  {#if !stats}
    <p class="muted">…</p>
  {:else}
    {#if books.length}
      <label class="which"
        >{t("level.book")}
        <select value={book?.path ?? ""} onchange={(e) => (bookPath = e.currentTarget.value)}>
          <option value="">{t("series.all")}</option>
          {#each books as b (b.path)}<option value={b.path}>{b.title}</option>{/each}
        </select>
      </label>
    {/if}
    <section class="tiles" aria-label={t("statsView.totals")}>
      {#each [
        { label: t("stats.words"), value: n(stats.words) },
        gamePages !== null
          ? { label: t("statsView.pages"), value: n(gamePages), hint: t(p.project.settings.gamebook.onePerPage ? "gamebook.pagesOnePerPage" : "gamebook.pagesContinuous", { size: n(p.project.settings.pages.size) }) }
          : { label: t("statsView.pages"), value: n(pageCount(stats, p.project.settings.pages), 1), hint: t(p.project.settings.pages.unit === "words" ? "statsView.pagesWords" : "statsView.pagesCharacters", { size: n(p.project.settings.pages.size) }) },
        { label: t("stats.characters"), value: n(stats.characters) },
        { label: t("statsView.chapters"), value: n(stats.chapters.length) },
        { label: t("statsView.scenes"), value: n(stats.scenes.length) },
        { label: t("stats.readingTime"), value: t("statsView.hours", { h: n(readingMinutes(stats.words, p.project.settings.style.readingSpeed) / 60, 1) }) },
      ] as tile (tile.label)}
        <div class="tile" data-tip={tile.hint}>
          <span class="value">{tile.value}</span>
          <span class="label">{tile.label}</span>
        </div>
      {/each}
    </section>

    <section>
      <h2>{t("statsView.goals")}</h2>
      <div class="choices">
        <span class="muted small">{t("statsView.goalUnit")}</span>
        <div class="segmented" role="group" aria-label={t("statsView.goalUnit")} data-tip={t("tip.goalUnit")}>
          {#each [["words", "stats.words"], ["characters", "stats.characters"]] as const as [id, key] (id)}
            <button aria-pressed={goalUnit === id} onclick={() => void setUnit(id)}>{t(key)}</button>
          {/each}
        </div>
      </div>
      {#if converted}<p class="muted small">{converted}</p>{/if}
      {#if ownGoals.length}
        <div class="own-goals">
          <p>{t("statsView.ownGoals", { n: ownGoals.length })}</p>
          <ul>
            {#each ownGoals as g (g.path)}
              <li><span>{g.title}</span><span class="num">{n(g.goal)} → {n(g.to)}</span></li>
            {/each}
          </ul>
          <div class="own-actions">
            <button class="primary" disabled={convertingOwn} onclick={convertOwnGoals}>{t("statsView.ownGoalsConvert", { n: ownGoals.length })}</button>
            <button disabled={convertingOwn} onclick={() => (ownGoals = [])}>{t("statsView.ownGoalsKeep")}</button>
          </div>
        </div>
      {/if}
      <form
        class="goals"
        onsubmit={(e) => {
          e.preventDefault();
          // Enter in a field: leaving it saves it.
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <label>{tu("statsView.goalWords", goalUnit)} <input type="number" min="0" bind:value={goals.words} onfocus={() => (editingGoal = true)} onblur={() => (editingGoal = false)} onchange={() => saveGoal("words")} /></label>
        <label>{t("statsView.deadline")} <input type="date" bind:value={goals.deadline} onfocus={() => (editingGoal = true)} onblur={() => (editingGoal = false)} onchange={() => saveGoal("deadline")} /></label>
        <label>{tu("statsView.daily", goalUnit)} <input type="number" min="0" bind:value={goals.daily} onfocus={() => (editingGoal = true)} onblur={() => (editingGoal = false)} onchange={() => saveGoal("daily")} /></label>
        <fieldset class="weekdays">
          <legend>{t("statsView.writingDays")}</legend>
          {#each weekdays as w (w.day)}
            <label class="day"><input type="checkbox" checked={goals.days.includes(w.day)} onchange={() => toggleDay(w.day)} /> {w.name}</label>
          {/each}
        </fieldset>
      </form>
      {#if progress && goalsSet.words > 0}
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress.share * 100)} aria-label={tu("statsView.goalWords", goalUnit)}>
          <span style:width="{progress.share * 100}%"></span>
        </div>
        <p class="line">
          {tu("statsView.progress", goalUnit, { done: n(written), goal: n(goalsSet.words), share: n(progress.share * 100) })}
          {#if progress.remaining === 0}
            {t("statsView.reached")}
          {:else if progress.daysLeft !== null && progress.daysLeft > 0 && progress.perDay !== null}
            {tu("statsView.perDay", goalUnit, { words: n(progress.perDay), days: n(progress.writingDaysLeft ?? progress.daysLeft) })}
          {:else if progress.daysLeft !== null}
            {tu("statsView.late", goalUnit, { words: n(progress.remaining) })}
          {/if}
        </p>
      {/if}
      <p class="line">
        {#if !user}
          {tu("statsView.noName", goalUnit)}
        {:else}
          {tu("statsView.today", goalUnit, { words: n(mine.get(today) ?? 0) })}{#if goalsSet.daily > 0 && !restDay}{" "}{t("statsView.ofDaily", { goal: n(goalsSet.daily) })}{/if}.
          {#if restDay}{t("statsView.restDay")}{/if}
          {#if days > 0}{t(days === 1 ? "statsView.streakOne" : "statsView.streak", { days })}{/if}
        {/if}
      </p>
    </section>

    <section>
      <h2>{t("statsView.recent")}</h2>
      <p class="muted small">{tu("statsView.recentHint", goalUnit)}{#if book}{" "}{t("series.wholeSeries")}{/if}</p>
      <div class="chart" role="img" aria-label={t("statsView.recent")}>
        {#if p.project.settings.goals.daily > 0}
          <div class="goal-line" style:bottom="{(p.project.settings.goals.daily / chartMax) * 100}%" data-label={t("statsView.dailyShort", { goal: n(p.project.settings.goals.daily) })}></div>
        {/if}
        {#each recent as day, i (day.key)}
          <div
            class="col"
            role="presentation"
            onmouseenter={() => (hovered = i)}
            onmouseleave={() => (hovered = null)}
          >
            {#if day.words > 0}<span class="mark" style:height="{(day.words / chartMax) * 100}%"></span>{/if}
            {#if hovered === i}
              <span class="tooltip" class:left={i > 22}>{day.label}: <b>{n(day.words)}</b></span>
            {/if}
          </div>
        {/each}
      </div>
      <div class="axis"><span>{recent[0].label}</span><span>{recent[29].label}</span></div>
      {#if people.length}
        <table>
          <thead>
            <tr><th>{t("statsView.person")}</th><th class="num">{t("statsView.todayShort")}</th><th class="num">{t("statsView.week")}</th><th class="num">{t("statsView.minutes")}</th></tr>
          </thead>
          <tbody>
            {#each people as person (person.user)}
              <tr><td>{person.user}</td><td class="num">{n(person.today)}</td><td class="num">{n(person.last7)}</td><td class="num">{n(person.minutes)}</td></tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>

    {#if lengths && lengths.rows.length}
      <section>
        <h2>{t("statsView.length")}</h2>
        <div class="choices">
          <div class="segmented" role="group" aria-label={t("statsView.measure")}>
            {#each [["words", "stats.words"], ["characters", "stats.characters"]] as const as [id, key] (id)}
              <button aria-pressed={unit === id} onclick={() => setLength({ statsUnit: id })}>{t(key)}</button>
            {/each}
          </div>
          {#if levels.length > 1}
            <div class="segmented" role="group" aria-label={t("statsView.level")}>
              {#each levels as id (id)}
                <button aria-pressed={level === id} onclick={() => setLength({ statsLevel: id })}>{t(levelPlural[id])}</button>
              {/each}
            </div>
          {/if}
        </div>
        <p class="line">
          {t("statsView.lengthSummary", { average: n(lengths.average), median: n(lengths.median) })}
          {#if lengths.shortest && lengths.longest && lengths.shortest !== lengths.longest}
            {t("statsView.lengthRange", { shortest: lengths.shortest.title, short: n(lengths.shortest.length), longest: lengths.longest.title, long: n(lengths.longest.length) })}
          {/if}
        </p>
        <table class="chapters">
          <thead>
            <tr>
              <th>{t(levelName[level])}</th>
              {#if level !== "part" && lengths.rows.some((r) => r.within)}<th>{t(level === "scene" ? "statsView.within" : "level.part")}</th>{/if}
              {#if level !== "scene"}<th class="num">{t("statsView.scenes")}</th>{/if}
              <th class="num">{t(unit === "words" ? "stats.words" : "stats.characters")}</th>
              <th class="num">%</th>
              <th class="share"></th>
            </tr>
          </thead>
          <tbody>
            {#each lengths.rows as row (row.path)}
              <tr class:outside={row.path === ""}>
                <td>
                  {#if row.path}
                    <button class="link" onclick={() => nav?.open(row.path)}>{row.title}</button>
                  {:else}
                    {t("statsView.outsideParts")}
                  {/if}
                </td>
                {#if level !== "part" && lengths.rows.some((r) => r.within)}<td class="small">{row.within}</td>{/if}
                {#if level !== "scene"}<td class="num">{n(row.scenes)}</td>{/if}
                <td class="num">{n(row.length)}</td>
                <td class="num">{n(row.share * 100, 1)}</td>
                <td class="share"><span style:width="{(row.length / longest) * 100}%"></span></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/if}

    <section>
      <h2>{t("statsView.mentions")}</h2>
      <p class="muted small">{t("statsView.mentionsHint")}</p>
      {#if named.some((m) => m.count > 0)}
        <table>
          <thead>
            <tr><th>{t("statsView.note")}</th><th>{t("views.field.type")}</th><th class="num">{t("statsView.times")}</th><th class="num">{t("statsView.scenes")}</th><th>{t("statsView.firstLast")}</th></tr>
          </thead>
          <tbody>
            {#each named.filter((m) => m.count > 0) as m (m.path)}
              <tr>
                <td><button class="link" onclick={() => nav?.open(m.path)}>{m.title}</button></td>
                <td>{typeName(m.type)}</td>
                <td class="num">{n(m.count)}</td>
                <td class="num">{n(m.scenes.length)}</td>
                <td class="small">{sceneTitle(m.scenes[0])}{#if m.scenes.length > 1} … {sceneTitle(m.scenes[m.scenes.length - 1])}{/if}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
      {#if named.some((m) => m.count === 0)}
        <button class="small-button" aria-expanded={showUnnamed} onclick={() => (showUnnamed = !showUnnamed)}>
          {t("statsView.unnamed", { count: named.filter((m) => m.count === 0).length })}
        </button>
        {#if showUnnamed}
          <p class="chips">
            {#each named.filter((m) => m.count === 0) as m (m.path)}
              <button class="chip" onclick={() => nav?.open(m.path)}>{m.title}</button>
            {/each}
          </p>
        {/if}
      {/if}
    </section>

    <section>
      <h2>{t("statsView.frequent")}</h2>
      <p class="muted small">{t("statsView.frequentHint")}</p>
      <ol class="words">
        {#each words as w (w.word)}
          <li><span>{w.word}</span> <span class="count">{n(w.count)}</span></li>
        {/each}
      </ol>
    </section>

    {#if stats.scenes.length}
      <section data-testid="checks">
        <h2>{t("checks.title")}</h2>
        <p class="muted small">{t("checks.hint")}</p>
        {#if checks.every((c) => !c.items.length)}
          <p class="small">{t("checks.none")}</p>
        {/if}
        {#each checks.filter((c) => c.items.length) as c (c.kind)}
          <details class="check">
            <summary>{checkTitle(c.kind)} <span class="count">{n(c.items.length)}</span></summary>
            {#if c.kind === "backwards"}<p class="muted small">{t("checks.backwards.hint")}</p>{/if}
            <ul class="found">
              {#each c.items as item, i (i)}
                <li>
                  <button class="link" onclick={() => openCheck(item)}>{item.title}</button>
                  <span class="excerpt">{checkLine(c.kind, item)}</span>
                </li>
              {/each}
            </ul>
          </details>
        {/each}
      </section>
    {/if}

    {#if style && style.words > 0}
      <section>
        <h2>{t("style.title")}</h2>
        <p class="muted small">{t("style.hint")}</p>
        <div class="tiles">
          {#each [
            { label: t("style.average"), value: n(style.average, 1), hint: t("style.averageHint") },
            { label: t("style.long"), value: n(style.longCount), hint: t("style.longHint", { n: p.project.settings.style.longSentence }) },
            { label: t("style.adverbs"), value: n(style.adverbCount), hint: t("style.adverbsHint", { n: n((style.adverbCount / style.words) * 1000, 1) }) },
            { label: t("style.dialogue"), value: `${n((style.dialogue / style.words) * 100)}%`, hint: t("style.dialogueHint") },
            { label: t("style.repetitions"), value: n(style.repetitionCount), hint: t("style.repetitionsHint", { n: p.project.settings.style.repetitionWindow }) },
          ] as tile (tile.label)}
            <div class="tile" data-tip={tile.hint}>
              <span class="value">{tile.value}</span>
              <span class="label">{tile.label}</span>
            </div>
          {/each}
        </div>
        {#if style.repetitions.length}
          <h3>{t("style.closest")}</h3>
          <ul class="examples">
            {#each style.repetitions as r, i (i)}
              <li>
                <button class="link" onclick={() => openPlace(r.path, r.place, r.word)}>{r.title}</button>
                <span class="excerpt">«{r.excerpt}»</span>
              </li>
            {/each}
          </ul>
        {/if}
        {#if style.long.length}
          <h3>{t("style.longest")}</h3>
          <ul class="examples">
            {#each style.long.slice(0, 8) as l, i (i)}
              <li>
                <button class="link" onclick={() => openPlace(l.path, l.place)}>{l.title}</button>
                <span class="count">{t("style.words", { n: n(l.words) })}</span>
                <span class="excerpt">{l.excerpt}</span>
              </li>
            {/each}
          </ul>
        {/if}
        {#if style.adverbs.length}
          <h3>{t("style.frequentAdverbs")}</h3>
          <ol class="words">
            {#each style.adverbs as w (w.word)}
              <li><span>{w.word}</span> <span class="count">{n(w.count)}</span></li>
            {/each}
          </ol>
        {/if}
      </section>
    {/if}
  {/if}
</div>

<style>
  .which {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
  }
  .stats {
    overflow: auto;
    height: 100%;
    padding: 16px 24px 48px;
    display: grid;
    gap: 24px;
    align-content: start;
    grid-template-columns: minmax(0, 1fr);
    max-width: 980px;
  }
  section {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
  h2 {
    font-size: 16px;
    margin: 0;
  }
  h3 {
    font-size: 13px;
    margin: 8px 0 0;
  }
  .check summary {
    cursor: pointer;
    font-size: 14px;
    padding: 3px 0;
  }
  .check summary .count {
    margin-left: 6px;
    color: var(--text-muted);
  }
  .check .found {
    list-style: none;
    margin: 2px 0 8px 16px;
    padding: 0;
    display: grid;
    gap: 4px;
    font-size: 13px;
  }
  .check .found .excerpt {
    margin-left: 6px;
    color: var(--text-muted);
  }
  .examples {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 6px;
    font-size: 13px;
  }
  .examples li {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: baseline;
  }
  .examples .excerpt {
    color: var(--text-muted);
    font-family: var(--editor-font);
  }
  .examples .count {
    color: var(--text-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 10px;
  }
  .tile {
    display: grid;
    gap: 2px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg-panel);
  }
  .tile .value {
    font-size: 24px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .tile .label,
  .muted {
    color: var(--text-muted);
    font-size: 13px;
  }
  .small {
    font-size: 12px;
  }
  .error {
    color: var(--danger);
  }
  .goals {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    font-size: 13px;
  }
  .goals label {
    display: grid;
    gap: 4px;
  }
  .goals input {
    width: 160px;
  }
  .weekdays {
    flex-basis: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    border: none;
    padding: 0;
    margin: 0;
  }
  .weekdays legend {
    padding: 0;
    margin-bottom: 4px;
  }
  .goals .day {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .goals .day input {
    width: auto;
    margin: 0;
  }
  .bar {
    height: 10px;
    border-radius: 5px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
    border-radius: 0 4px 4px 0;
  }
  .line {
    margin: 0;
    font-size: 14px;
  }
  .chart {
    position: relative;
    display: grid;
    grid-template-columns: repeat(30, minmax(0, 1fr));
    align-items: end;
    height: 140px;
    border-bottom: 1px solid var(--border);
  }
  .col {
    position: relative;
    height: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 0 1px;
  }
  .col:hover {
    background: rgba(47, 95, 158, 0.06);
    background: color-mix(in srgb, var(--accent) 6%, transparent);
  }
  .mark {
    display: block;
    width: 100%;
    max-width: 18px;
    min-height: 2px;
    background: var(--accent);
    border-radius: 4px 4px 0 0;
  }
  .tooltip {
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    font-size: 12px;
    padding: 3px 6px;
    border-radius: 4px;
    background: var(--bg);
    border: 1px solid var(--border);
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.12);
    z-index: 2;
  }
  .tooltip.left {
    left: auto;
    right: 0;
    transform: none;
  }
  .goal-line {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px dashed var(--text-muted);
    pointer-events: none;
  }
  .goal-line::after {
    content: attr(data-label);
    position: absolute;
    right: 0;
    bottom: 2px;
    font-size: 11px;
    color: var(--text-muted);
  }
  .axis {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--text-muted);
  }
  table {
    border-collapse: collapse;
    width: 100%;
    font-size: 14px;
  }
  th,
  td {
    text-align: left;
    padding: 4px 8px;
    border-bottom: 1px solid var(--border);
  }
  th {
    font-weight: 600;
    font-size: 13px;
  }
  .num {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .share {
    width: 30%;
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
  }
  .segmented {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow: hidden;
  }
  .segmented button {
    border: none;
    border-radius: 0;
    font-size: 13px;
    padding: 4px 10px;
    background: none;
  }
  .segmented button + button {
    border-left: 1px solid var(--border);
  }
  .segmented button[aria-pressed="true"] {
    background: rgba(47, 95, 158, 0.16);
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: var(--accent);
  }
  tr.outside td {
    color: var(--text-muted);
    font-style: italic;
  }
  .share span {
    display: block;
    height: 8px;
    background: var(--accent);
    border-radius: 0 4px 4px 0;
    opacity: 0.7;
  }
  .link {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent);
    font: inherit;
    text-align: left;
  }
  .small-button {
    justify-self: start;
    font-size: 12px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
  }
  .chip {
    font-size: 12px;
    padding: 2px 8px;
    border-radius: 12px;
  }
  .words {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 2px 16px;
    margin: 0;
    padding-left: 24px;
    font-size: 14px;
  }
  .words .count {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .own-goals {
    display: grid;
    gap: 8px;
    max-width: 560px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    font-size: 13px;
  }
  .own-goals p {
    margin: 0;
  }
  .own-goals ul {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 180px;
    overflow: auto;
  }
  .own-goals li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 2px 0;
  }
  .own-goals .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: var(--text-muted);
  }
  .own-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  :global(html[data-width="narrow"]) .stats {
    padding: 12px 16px 48px;
  }
  :global(html[data-width="narrow"]) .goals > label {
    flex: 1 1 140px;
    min-width: 0;
  }
  :global(html[data-width="narrow"]) .goals > label input {
    width: 100%;
    min-width: 0;
  }
  /* A table wider than a phone scrolls sideways on its own, so the page stays put. */
  :global(html[data-width="narrow"]) table {
    display: block;
    overflow-x: auto;
    font-size: 13px;
  }
  :global(html[data-width="narrow"]) th,
  :global(html[data-width="narrow"]) td {
    padding: 4px 6px;
  }
</style>
