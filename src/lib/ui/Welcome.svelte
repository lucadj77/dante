<script lang="ts">
  import { EpubError } from "$lib/core/import/epub";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import { open } from "@tauri-apps/plugin-dialog";
  import { sanitizeTitle } from "$lib/core/naming";
  import { Project } from "$lib/core/project";
  import { NOVEL_LANGUAGES, parseSettings, SETTINGS_FILE } from "$lib/core/settings";
  import { coverSvg, resolveCover, svgUrl, type CoverSettings } from "$lib/core/cover";
  import CoverPicker from "./CoverPicker.svelte";
  import { coverPicture } from "./coverImage";
  import AuthorsInput from "./AuthorsInput.svelte";
  import { authorsOf } from "$lib/core/export/files";
  import { sampleProject } from "$lib/sample";
  import { app, exportPreferences, forgetProject, num, recent, rememberProject, saveAppSettings, t } from "$lib/state.svelte";
  import { inTauri, TauriFs } from "$lib/tauriFs";
  import { BrowserFs } from "$lib/browserFs";
  import { addLauncher, folderFs, openProjectAt, openProjectIn, Refusal } from "$lib/opening";
  import { allow, browserFolderPath, browserStorage, chooseFolder, newBrowserFolder, forgetFolder, isWebPath, rememberFolder, webFolders, webFs } from "$lib/webFolders";
  import DriveProjects from "./DriveProjects.svelte";
  import { MemoryFs } from "$lib/core/fs";
  import type { DocxContent } from "$lib/core/import/docx";
  import { readDocumentFile } from "$lib/core/import/any";
  import Dialog from "./Dialog.svelte";
  import { ScrivenerError } from "$lib/core/import/scrivener";
  import { noteDestination, type NoteDestination } from "$lib/core/project";
  import { defaultTypes } from "$lib/core/settings";
  import { counts, defaultBlankLines, defaultRoles, type BlankLines, type HeadingRole, type ImportedBook, type Mark } from "$lib/core/import/structure";
  import { names } from "./NamesDialog.svelte";
  import WordImport from "./WordImport.svelte";
  import { pickDocumentFile } from "./wordFile";
  import { pickScrivener } from "./scrivenerFile";
  import { openHelp } from "./help.svelte";

  let { onOpen }: { onOpen: (project: Project) => void } = $props();
  let error = $state("");
  let notice = $state("");
  const desktop = inTauri();
  /** A Chromium browser, which can work on a folder of the computer. */
  const web = webFolders();
  /** Projects are folders of the computer, in the app or in such a browser. */
  const folders = desktop || web;
  /** A browser that keeps folders of its own, where projects brought from Drive live. */
  const local = !desktop && browserStorage();
  let fromDrive = $state(false);

  // New project form.
  let creating = $state(false);
  let title = $state("");
  let subtitle = $state("");
  /** The cover's picture chosen in the form, saved among the attachments once the project exists. */
  let coverImage = $state<{ name: string; data: Uint8Array } | null>(null);
  let authors = $state<string[]>(app.settings.userName ? [app.settings.userName] : []);
  let language = $state(app.settings.language);
  let parent = $state("");
  /** In a browser, the folder chosen as `parent`. */
  let parentHandle: FileSystemDirectoryHandle | null = null;
  let busy = $state(false);
  let formError = $state<HTMLElement | null>(null);
  $effect(() => {
    if (error && formError) formError.scrollIntoView({ block: "nearest" });
  });
  /** Follows the title until the writer picks shapes or colours. */
  let cover = $state<CoverSettings>({ template: "", palette: "" });

  /** Covers of the recent projects, drawn from each project's settings. */
  let covers = $state<Record<string, string>>({});
  $effect(() => {
    for (const r of recent.projects) {
      if (covers[r.path]) continue;
      const fallback = svgUrl(coverSvg({ title: r.title, authors: [] }, { template: "", palette: "" }));
      covers[r.path] = fallback;
      if (!folders) continue;
      // A browser shows the real cover only of folders it may read without asking.
      void (isWebPath(r.path) ? webFs(r.path, false) : folderFs(r.path))
        .then(async (fs) => {
          if (!fs) throw new Error();
          const settings = parseSettings(await fs.readText(SETTINGS_FILE));
          const picture = await coverPicture(fs, settings.cover);
          covers[r.path] = svgUrl(coverSvg({ ...settings, title: settings.title || r.title }, settings.cover, picture ? { url: picture } : undefined));
        })
        .catch(() => {
          // A project without settings, or out of reach: the title alone makes its cover.
        });
    }
  });
  const folderName = $derived(sanitizeTitle(title));
  /** A book read from a Word file, made into the new project instead of an empty one. */
  let content = $state<DocxContent | null>(null);
  /** What each heading level of the Word file becomes; the writer can change it. */
  let roles = $state<Record<number, HeadingRole>>({});
  /** How many empty paragraphs in a row start a new scene; 0 when they never do. */
  let blanks = $state<BlankLines>(0);
  /** What the writer said single lines of the Word file are, in the preview. */
  let marks = $state<Record<number, Mark>>({});
  /** The preview of the Word file is open. */
  let previewing = $state(false);
  /** The book as the preview left it. */
  let imported = $state<ImportedBook | null>(null);
  let importedFrom = $state("");
  let fromScrivener = $state(false);
  const importedCounts = $derived(imported ? counts(imported) : null);
  /** Where the writer sends each group of notes from Scrivener; the others go where Dante guesses. */
  let destinations = $state<Record<string, NoteDestination>>({});
  /** The groups of notes beside the book, as the binder has them, with how many each holds. */
  const noteGroups = $derived.by(() => {
    const groups = new Map<string, { research: boolean; count: number }>();
    for (const note of content?.notes ?? []) {
      const group = groups.get(note.group) ?? { research: note.research, count: 0 };
      group.count++;
      groups.set(note.group, group);
    }
    return [...groups].map(([name, g]) => ({ name, ...g }));
  });
  const newTypes = $derived(defaultTypes(language));
  const destinationOf = (group: { name: string; research: boolean }) => destinations[group.name] ?? noteDestination(newTypes, group.name, group.research);
  const novelLanguages = NOVEL_LANGUAGES;
  /** The starting views of a new novel: a board and a table of the scenes. */
  const starters = () => ({ board: t("views.starter.board"), scenes: t("views.starter.scenes") });

  async function openPath(path: string) {
    onOpen(await openProjectAt(path));
  }

  async function openFolder() {
    error = "";
    try {
      if (web) {
        const handle = await chooseFolder();
        if (!handle) return;
        if (!(await allow(handle))) {
          error = t("welcome.denied");
          return;
        }
        const path = await rememberFolder(handle);
        onOpen(await openProjectIn(new BrowserFs(handle, path), path));
        return;
      }
      const folder = await open({ directory: true, multiple: false });
      if (typeof folder === "string") await openPath(folder);
    } catch (e) {
      error = e instanceof Refusal ? e.message : failure(e);
    }
  }

  async function openRecent(path: string) {
    error = "";
    notice = "";
    try {
      if (isWebPath(path)) {
        const fs = await webFs(path).catch(() => null);
        const name = recent.projects.find((r) => r.path === path)?.folder ?? "";
        if (!fs) {
          error = t("welcome.denied");
          return;
        }
        if (!(await fs.list("").then(() => true, () => false))) {
          forget(path);
          notice = t("welcome.missing", { path: name });
          return;
        }
        onOpen(await openProjectIn(fs, path));
        return;
      }
      if (!(await new TauriFs(path).exists(""))) {
        forgetProject(path);
        notice = t("welcome.missing", { path });
        return;
      }
      await openPath(path);
    } catch (e) {
      error = e instanceof Refusal ? e.message : failure(e);
    }
  }

  function forget(path: string) {
    forgetProject(path);
    if (isWebPath(path)) void forgetFolder(path).catch(() => {});
  }

  async function chooseParent() {
    if (web) {
      const handle = await chooseFolder().catch(() => null);
      if (handle && (await allow(handle))) {
        parentHandle = handle;
        parent = handle.name;
      }
      return;
    }
    const folder = await open({ directory: true, multiple: false });
    if (typeof folder === "string") parent = folder;
  }

  /** Reads a Word file and opens the form of a new project made from it. */
  async function importWord(bytes: Uint8Array, fileName: string) {
    error = "";
    try {
      preview(await readDocumentFile(bytes, fileName, { note: t("import.note") }), fileName);
    } catch (e) {
      error = t("import.failed", { name: fileName, message: e instanceof EpubError ? t(`epub.${e.reason}`) : e instanceof Error ? e.message : String(e) });
    }
  }

  /** Reads a Scrivener project and opens its preview, as a Word file's. */
  async function chooseScrivener() {
    error = "";
    choosingImport = false;
    try {
      const picked = await pickScrivener(t("untitled"));
      if (picked) preview(picked.content, picked.name, true);
    } catch (e) {
      const message = e instanceof ScrivenerError ? t(`scrivener.${e.reason}`) : e instanceof Error ? e.message : String(e);
      error = t("import.failed", { name: "Scrivener", message });
    }
  }

  /** Shows the preview of a book read from another program, before the new project's form. */
  function preview(read: DocxContent, fileName: string, scrivener = false) {
    fromScrivener = scrivener;
    roles = defaultRoles(read.blocks);
    blanks = defaultBlankLines(read.blocks);
    marks = {};
    content = read;
    destinations = {};
    importedFrom = fileName;
    imported = null;
    title = "";
    if (read.author) authors = authorsOf(read.author);
    previewing = true;
  }

  /** The settings of this computer, open from the start screen: shown on the example, which they never change. */
  let settingsOf = $state<Project | null>(null);
  async function openSettings() {
    settingsOf = await Project.open(sampleProject(app.settings.language), app.settings.language);
  }
  /** The choice of what to import from is open. */
  let choosingImport = $state(false);

  async function chooseWord() {
    error = "";
    choosingImport = false;
    try {
      const file = await pickDocumentFile(t("import.documents"));
      if (file) await importWord(file.bytes, file.name);
    } catch (e) {
      error = failure(e);
    }
  }

  /** Goes on from the preview to the new project's form. */
  function previewed(book: ImportedBook) {
    imported = book;
    previewing = false;
    if (!title.trim()) title = book.title || importedFrom.replace(/\.(docx|odt|rtf|md|markdown|txt|scriv|zip)$/i, "");
    creating = true;
  }

  function cancel() {
    creating = false;
    previewing = false;
    content = null;
    imported = null;
  }

  async function create() {
    error = "";
    // The button stays active and says what is missing: a greyed button told the writer nothing.
    if (!folderName) return;
    if (folders && !parent) {
      error = t("welcome.chooseFirst");
      return;
    }
    busy = true;
    try {
      if (web && parentHandle) {
        const dir = await parentHandle.getDirectoryHandle(folderName, { create: true });
        const path = await rememberFolder(dir);
        await made(new BrowserFs(dir, path), path, `${parent}/${folderName}`);
        return;
      }
      if (!folders && local) {
        // Safari, Firefox, a phone or a tablet: the novel lives in the browser's own storage.
        const dir = await newBrowserFolder(folderName);
        const path = browserFolderPath(dir);
        await made(new BrowserFs(dir, path), path, folderName);
        return;
      }
      if (!desktop) {
        // In a browser an imported book can be tried, kept only while the page is open.
        const { project } = await Project.create(new MemoryFs({}), { title: title.trim(), subtitle, authors, language, cover: resolveCover(cover, title), coverImage: coverImage ?? undefined }, null, exportPreferences(), starters());
        if (imported) {
          await project.importBook(imported);
          names.afterImport = true;
        }
        if (imported && content?.notes) await project.importNotes(content.notes, chosenDestinations());
        onOpen(project);
        return;
      }
      const path = `${parent.replace(/[\\/]+$/, "")}/${folderName}`;
      await made(new TauriFs(path), path, path);
    } catch (e) {
      error = failure(e);
    } finally {
      busy = false;
    }
  }

  /** Every group's place, as chosen or guessed, so the project does not guess again. */
  function chosenDestinations(): Record<string, NoteDestination> {
    return Object.fromEntries(noteGroups.map((g) => [g.name, destinationOf(g)]));
  }

  /** Makes the new project in `fs`, an empty folder, and opens it. */
  async function made(fs: TauriFs | BrowserFs, path: string, shown: string) {
    if ((await fs.exists("")) && (await fs.list("")).length > 0) {
      error = t("welcome.notEmpty", { path: shown });
      return;
    }
    const { project } = await Project.create(
      fs,
      { title: title.trim(), subtitle, authors, language, cover: resolveCover(cover, title), coverImage: coverImage ?? undefined },
      imported ? null : { chapter: t("untitled"), scene: t("untitledScene") },
      exportPreferences(),
      starters(),
    );
    if (imported) {
      await project.importBook(imported);
      names.afterImport = true;
    }
    if (imported && content?.notes) await project.importNotes(content.notes, chosenDestinations());
    await addLauncher(project);
    // The first author's name is offered again next time.
    const first = authors.find((a) => a.trim())?.trim();
    if (first && !app.settings.userName) saveAppSettings({ ...app.settings, userName: first });
    rememberProject(path, project.settings.title, fs instanceof BrowserFs ? fs.name : undefined);
    onOpen(project);
  }

  async function openSample() {
    onOpen(await Project.open(sampleProject(app.settings.language), app.settings.language));
  }

  const dateFormat = $derived(new Intl.DateTimeFormat(app.settings.language, { dateStyle: "medium" }));
</script>

{#if previewing && content}
  <WordImport
    {content}
    fileName={importedFrom}
    bind:roles
    bind:blanks
    bind:marks
    action={t("import.continue")}
    note={fromScrivener ? t("import.howScrivener") : undefined}
    onDone={previewed}
    onCancel={cancel}
  />
{/if}

<main>
  <h1>{t("app.name")}</h1>

  {#if creating}
    <h2>{imported ? t("import.title") : t("welcome.new")}</h2>
    {#if imported && importedCounts}
      <p class="summary">
        {t("import.found", { file: importedFrom })}
        {#if importedCounts.parts}{t("import.parts", { n: importedCounts.parts })},{/if}
        {t("import.counts", { chapters: importedCounts.chapters, scenes: importedCounts.scenes, words: num(importedCounts.words), characters: num(importedCounts.characters) })}
        {#if content?.notes?.length}{t("import.notes", { n: content.notes.length })}{/if}
        <button type="button" class="link" onclick={() => { creating = false; previewing = true; }}>{t("import.review")}</button>
      </p>
    {/if}
    <form
      onsubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <label>{t("settings.title")} <input bind:value={title} required /></label>
      <label>{t("settings.subtitle")} <input bind:value={subtitle} /></label>
      <AuthorsInput bind:authors />
      <label
        >{t("settings.language")}
        <select bind:value={language}>
          {#each novelLanguages as l (l.code)}
            <option value={l.code}>{l.name}</option>
          {/each}
        </select>
      </label>
      {#if imported && noteGroups.length}
        <fieldset class="destinations">
          <legend>{t("import.notesWhere")}</legend>
          {#each noteGroups as group (group.name)}
            <label
              ><span>{group.name} <span class="count">({group.count})</span></span>
              <select value={destinationOf(group)} onchange={(e) => (destinations = { ...destinations, [group.name]: e.currentTarget.value as NoteDestination })}>
                {#each Object.entries(newTypes) as [id, type] (id)}
                  <option value={`codex:${id}`}>{t("section.codex")} › {type.folder}</option>
                {/each}
                <option value="research">{t("section.notes")} › {t("section.research")}</option>
                <option value="laboratory">{t("section.notes")} › {t("section.laboratory")}</option>
                <option value="skip">{t("import.notesSkip")}</option>
              </select></label
            >
          {/each}
        </fieldset>
      {/if}
      <div class="field">
        <span class="label">{t("cover.title")}</span>
        <CoverPicker bind:cover bind:pending={coverImage} text={{ title, subtitle, authors }} />
      </div>
      {#if folders}
      <div class="where">
        <span class="label">{t("welcome.where")}</span>
        <button type="button" onclick={chooseParent}>{t("welcome.choose")}</button>
        {#if parent && folderName}
          <span class="path">{parent.replace(/[\\/]+$/, "")}/{folderName}</span>
        {/if}
      </div>
      {/if}
      <div class="actions">
        <button class="primary" type="submit" disabled={busy}
          >{busy ? (imported ? t("import.creating") : t("welcome.creating")) : imported ? t("import.create") : t("welcome.create")}</button
        >
        <button type="button" onclick={cancel}>{t("welcome.cancel")}</button>
      </div>
      {#if error}
        <!-- Beside the button: below the cover the form is long, and an error at the foot of the page went unseen. -->
        <p class="error" bind:this={formError}><ErrorText text={error} /></p>
      {/if}
    </form>
  {:else}
    <!-- Three ways to start, each with a line that says what it does. -->
    <div class="choices">
      {#if folders || local}
        <button class="choice main" aria-label={t("welcome.new")} aria-describedby="welcome-new" onclick={() => (creating = true)}>
          <strong>{t("welcome.new")}</strong><span id="welcome-new">{t(folders ? "welcome.newHint" : "welcome.newHintBrowser")}</span>
        </button>
      {/if}
      {#if folders}
        <button class="choice" aria-label={t("welcome.open")} aria-describedby="welcome-open" onclick={openFolder}>
          <strong>{t("welcome.open")}</strong><span id="welcome-open">{t("welcome.openHint")}</span>
        </button>
      {/if}
      {#if local}
        <button class="choice" aria-label={t("drive.title")} aria-describedby="welcome-drive" onclick={() => (fromDrive = true)}>
          <strong>{t("drive.title")}</strong><span id="welcome-drive">{t("drive.welcomeHint")}</span>
        </button>
      {/if}
      <button class="choice" aria-label={t("import.other")} aria-describedby="welcome-import" onclick={() => (choosingImport = true)}>
        <strong>{t("import.other")}</strong><span id="welcome-import">{t("welcome.importHint")}</span>
      </button>
    </div>
    <p class="help-link">
      <button onclick={openSample}>{t("welcome.sample")}</button>
      <button class="link" onclick={() => openHelp("first")}>{t("welcome.help")}</button>
      <button class="link" onclick={() => void openSettings()}>{t("welcome.settings")}</button>
    </p>
    {#if !folders && !local}
      <p class="note">{t("welcome.browser")}</p>
    {/if}

    {#if (folders || local) && recent.projects.length > 0}
      <h2>{t("welcome.recent")}</h2>
      <ul class="recent">
        {#each recent.projects as r (r.path)}
          <li>
            <button class="item" title={r.folder ?? r.path} onclick={() => openRecent(r.path)}>
              <img class="cover" src={covers[r.path]} alt="" />
              <span class="name">{r.title}</span>
              <span class="date">{dateFormat.format(new Date(r.opened))}</span>
            </button>
            <button class="remove" aria-label={t("welcome.forget", { name: r.title })} title={t("welcome.forget", { name: r.title })} onclick={() => forget(r.path)}>×</button>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
  {#if settingsOf}
    <Dialog label={t("welcome.settings")} onClose={() => (settingsOf = null)} width={980} fill>
      <div class="settings-close"><button onclick={() => (settingsOf = null)}>{t("snap.close")}</button></div>
      {#await import("./SettingsView.svelte") then { default: SettingsView }}<SettingsView project={settingsOf} appOnly onSaved={async () => {}} />{/await}
    </Dialog>
  {/if}
  {#if fromDrive}
    <DriveProjects onClose={() => (fromDrive = false)} {onOpen} />
  {/if}
  {#if notice}
    <p class="note">{notice}</p>
  {/if}
  {#if error && !creating}
    <p class="error"><ErrorText text={error} /></p>
  {/if}
</main>

{#if choosingImport}
  <Dialog label={t("import.otherTitle")} onClose={() => (choosingImport = false)} width={520}>
    <h2 class="import-title">{t("import.otherTitle")}</h2>
    <div class="formats">
      <button onclick={chooseWord}>
        <strong>{t("import.documents")}</strong>
        <span>{t("import.documentsHint")}</span>
      </button>
      <button onclick={chooseScrivener}>
        <strong>Scrivener</strong>
        <span>{web ? t("import.scrivenerHintWeb") : t("import.scrivenerHint")}</span>
      </button>
    </div>
    <div class="import-close"><button onclick={() => (choosingImport = false)}>{t("tree.cancel")}</button></div>
  </Dialog>
{/if}

<style>
  main {
    max-width: 560px;
    margin: 14vh auto 0;
    padding: 0 16px 48px;
  }
  h1 {
    font-family: Georgia, serif;
    font-weight: 400;
    font-size: 40px;
    margin: 0 0 24px;
  }
  h2 {
    font-size: 16px;
    margin: 32px 0 8px;
  }
  p {
    color: var(--text-muted);
    line-height: 1.5;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 10px;
    margin-top: 16px;
  }
  .choice {
    display: grid;
    gap: 4px;
    align-content: start;
    padding: 12px 14px;
    text-align: left;
    border-radius: 10px;
  }
  .choice strong {
    font-size: 15px;
  }
  .choice span {
    font-size: 13px;
    line-height: 1.35;
    color: var(--text-muted);
  }
  .choice.main {
    border-color: var(--accent);
  }
  .choice.main strong {
    color: var(--accent);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }
  .summary {
    color: var(--text);
  }
  .link {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent);
    text-decoration: underline;
    cursor: pointer;
  }
  form {
    display: grid;
    gap: 12px;
  }
  label {
    display: grid;
    gap: 4px;
    color: var(--text-muted);
    font-size: 13px;
  }
  label input,
  label select {
    color: var(--text);
    font-size: 14px;
  }
  .where {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 13px;
  }
  .where .label {
    color: var(--text-muted);
    width: 100%;
  }
  .field {
    display: grid;
    gap: 4px;
  }
  .field .label {
    color: var(--text-muted);
    font-size: 13px;
  }
  .recent {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
    gap: 16px 12px;
  }
  .recent li {
    position: relative;
    min-width: 0;
  }
  .item {
    width: 100%;
    display: grid;
    gap: 2px;
    text-align: left;
    border: none;
    background: none;
    padding: 6px;
    border-radius: 6px;
  }
  .item:hover {
    background: var(--bg-hover);
  }
  .cover {
    width: 100%;
    aspect-ratio: 2 / 3;
    border-radius: 3px;
    box-shadow: 0 1px 4px rgb(0 0 0 / 25%);
    margin-bottom: 6px;
  }
  .name {
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .date {
    color: var(--text-muted);
    font-size: 12px;
  }
  .remove {
    position: absolute;
    top: 0;
    right: 0;
    width: 24px;
    height: 24px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: var(--bg-panel);
    opacity: 0;
  }
  .recent li:hover .remove,
  .remove:focus-visible {
    opacity: 1;
  }
  .note {
    font-size: 13px;
  }
  .help-link {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin: 14px 0 0;
    font-size: 13px;
  }
  .destinations {
    display: grid;
    gap: 0.4rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.5rem 0.75rem 0.75rem;
  }
  .destinations label {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
  }
  .destinations .count {
    opacity: 0.6;
  }
  .error {
    color: var(--danger);
  }
  .import-title {
    margin: 0;
    font-size: 17px;
  }
  .formats {
    display: grid;
    gap: 8px;
  }
  .formats button {
    display: grid;
    gap: 3px;
    padding: 10px 12px;
    text-align: left;
  }
  .formats span {
    color: var(--text-muted);
    font-size: 13px;
    font-weight: 400;
  }
  .import-close {
    display: flex;
    justify-content: flex-end;
  }
  .settings-close {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 8px;
  }
</style>
