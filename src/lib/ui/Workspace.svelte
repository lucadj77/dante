<script lang="ts">
  import { setEssential } from "./essential";
  import { projectKey } from "$lib/platform";
  import { onMount, untrack } from "svelte";
  import { onDisk } from "$lib/platform";
  import type { Project } from "$lib/core/project";
  import { app, openLook, saveAppSettings, t, zoom } from "$lib/state.svelte";
  import Dialog from "./Dialog.svelte";
  import { TauriFs } from "$lib/tauriFs";
  import { BrowserFs } from "$lib/browserFs";
  import type { MessageKey } from "$lib/i18n";
  import ManuscriptView from "./ManuscriptView.svelte";
  import { EXPORT_FOLDER } from "$lib/core/export/files";
  import CodexView from "./CodexView.svelte";
  import FilesView from "./FilesView.svelte";
  import ViewsView from "./ViewsView.svelte";
  import { flushSessions, startSessions } from "./sessions.svelte";
  import { isView } from "$lib/core/views";
  import QuickSearch from "./QuickSearch.svelte";
  import ReplacePanel from "./ReplacePanel.svelte";
  import TrashDialog from "./TrashDialog.svelte";
  import { backupOnClose, startTimedBackups } from "$lib/backups";
  import { help, openHelp } from "./help.svelte";
  import Icon, { type IconName } from "./Icon.svelte";
  import { calendarOf } from "$lib/core/calendar";
  import { provideNavigator } from "./navigation";
  import { besideText, closeOverlays, layout, toggle } from "./layout.svelte";
  import { edgeSwipe } from "./edgeSwipe";
  import type { NoteIndex } from "$lib/core/notes";
  import { noteType } from "$lib/core/notes";
  import { basename, dirname, isMarkdown, isWithin, join } from "$lib/core/path";
  import { linkTarget, resolveAlias, resolveLink } from "$lib/core/wikilinks";
  import LinkMenu, { type LinkMenuRequest } from "./LinkMenu.svelte";
  import { bibleNames, knownWords, NameMatcher } from "$lib/core/mentions";
  import { NAMES_EVENT } from "$lib/editor/mentions";
  import { imageMime, nameFromUrl, resolveImagePath, sniffImage } from "$lib/core/images";
  import type { LinkSuggestion } from "$lib/editor/links";
  import { folderNotePath } from "$lib/core/manuscript";
  import ConflictsDialog from "./ConflictsDialog.svelte";
  import SyncDialog from "./SyncDialog.svelte";
  import { longPress } from "./longPress";
  import { startAutoSync, syncBeforeClosing, syncStatus } from "./autoSync.svelte";
  import { viewport } from "./viewport.svelte";
  import { startPresence } from "./presence.svelte";
  import PaneArea from "./PaneArea.svelte";
  import { documents, flushAll } from "./documents.svelte";
  import NamesDialog, { names as namesFound } from "./NamesDialog.svelte";
  import NewParagraphDialog from "./NewParagraphDialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "./errors";
  import { gamebookOf } from "$lib/core/gamebook/marks";
  import { KEYS } from "$lib/core/gamebook/paragraphs";
  import { hiddenReference } from "$lib/core/gamebook/edit";
  import type { GamebookLinks, ParagraphChoice } from "$lib/editor/links";
  import {
    closePane,
    dropMissing,
    focusedPane,
    followMoves,
    loadPanes,
    openBeside,
    panes,
    setPanePath,
    type Pane,
  } from "./panes.svelte";

  let { project, onClose, onOpenProject }: { project: Project; onClose: () => void; onOpenProject?: (path: string) => Promise<void> } = $props();

  // The name signs comments and revisions and counts the day's writing: whoever opens a
  // shared folder without one is asked once, at once, instead of finding out days later.
  // svelte-ignore state_referenced_locally
  let askName = $state(onDisk(project.fs) && !app.settings.userName.trim() && !app.settings.nameAsked);
  let nameTyped = $state("");
  /** The other question of the first start: how much of Dante to see. */
  let startEssential = $state(false);
  function answerName(name: string) {
    askName = false;
    setEssential(startEssential);
    saveAppSettings({ ...app.settings, userName: name.trim() || app.settings.userName, nameAsked: true });
  }
  /** A reordering cut short was settled when the project opened: said once, until dismissed. */
  let recovered = $state(untrack(() => project.recovered));

  /** "files" shows any other folder, such as Templates, when a link leads there. */
  type Section = "manuscript" | "gamebook" | "codex" | "notes" | "views" | "stats" | "export" | "settings" | "files";
  const sections = $derived<{ id: Section & IconName }[]>([
    { id: "manuscript" },
    // A gamebook's table and checks, only when the module is on.
    ...(project.settings.gamebook.enabled ? [{ id: "gamebook" as const }] : []),
    { id: "codex" },
    // Research and Laboratory, side by side in one tree.
    { id: "notes" },
    { id: "views" },
    { id: "stats" },
    { id: "export" },
  ]);
  let section = $state<Section>("manuscript");
  /** The essential view leaves these to the commands of the search, unless one of them is open. */
  const ADVANCED: string[] = ["views", "stats"];
  const inBar = $derived(app.settings.essential ? sections.filter((s) => !ADVANCED.includes(s.id) || s.id === section) : sections);
  /** On a phone: the sheet with the sections that do not fit the bar at the bottom. */
  let moreSheet = $state(false);
  /** The sections that on a phone wait behind ⋯. */
  const MORE: string[] = ["stats", "export"];
  /** Sections with panels on the sides, which can be hidden. */
  const panels = $derived(section !== "export" && section !== "settings" && section !== "views" && section !== "stats" && section !== "gamebook");
  /** The tab of the gamebook section. */
  let gamebookTab = $state<"table" | "checks" | "register">("table");
  /** What each section shows, so coming back to it finds the same note. */
  let opened = $state<Partial<Record<Section, string | null>>>({});
  /** Root of the "files" section. */
  let filesRoot = $state("");
  interface Place {
    section: Section;
    path: string | null;
    filesRoot: string;
  }
  /** Places visited before the current one, for the Back button. */
  let previous = $state<Place[]>([]);
  const here = (): Place => ({ section, path: opened[section] ?? null, filesRoot });

  /** The manuscript shows the Back button only when a link led there. */
  let byLink = $state(false);

  function go(next: Section) {
    if (next === section) return;
    previous = [...previous, here()];
    section = next;
    byLink = false;
    closeOverlays();
  }

  /** What the quick search lists after ">": the sections and what shows or hides around the text. */
  const commands = $derived.by(() => {
    const list: { label: string; run: () => void }[] = sections.map((s) => ({ label: t("command.go", { name: t(`section.${s.id}` as MessageKey) }), run: () => go(s.id) }));
    list.push({ label: t("command.go", { name: t("section.settings") }), run: () => go("settings") });
    list.push({ label: t("quick.new"), run: () => void quickNote() });
    list.push({ label: t("help.title"), run: () => openHelp() });
    list.push({ label: t("trash.title"), run: () => (showTrash = true) });
    list.push({ label: t("sync.title"), run: () => (showSync = true) });
    list.push({ label: t("names.title"), run: () => (showNames = true) });
    list.push({ label: t("corrected.open"), run: () => (showCorrected = true) });
    list.push({ label: t(app.settings.essential ? "essential.leave" : "essential.enter"), run: () => setEssential(!app.settings.essential) });
    const flag = (on: boolean, name: string, run: () => void) => list.push({ label: t(on ? "command.hide" : "command.show", { name }), run });
    const setting = (key: "formatBar" | "statusBar" | "lineHighlight" | "namedNotes", name: string) =>
      flag(app.settings[key], name, () => saveAppSettings({ ...app.settings, [key]: !app.settings[key] }));
    setting("formatBar", t("more.formatBar"));
    setting("statusBar", t("more.statusBar"));
    setting("lineHighlight", t("tip.lineHighlight").split("\n")[0]);
    setting("namedNotes", t("tip.namedNotes").split("\n")[0]);
    list.push({ label: t(layout.left ? "nav.hideLeft" : "nav.showLeft"), run: () => toggle("left") });
    list.push({ label: t(layout.right ? "nav.hideRight" : "nav.showRight"), run: () => toggle("right") });
    list.push({ label: t(layout.wideNav ? "nav.hideNames" : "nav.showNames"), run: () => toggle("wideNav") });
    list.push({ label: t("app.close"), run: () => void close() });
    return list;
  });

  function back() {
    const place = previous.at(-1);
    previous = previous.slice(0, -1);
    if (!place) {
      section = "manuscript";
      return;
    }
    filesRoot = place.filesRoot;
    opened[place.section] = place.path;
    section = place.section;
    byLink = false;
  }

  /** The section a project path belongs to. */
  function sectionOf(path: string): { section: Section; root?: string } {
    const f = project.settings.folders;
    if (isWithin(path, f.manuscript)) return { section: "manuscript" };
    if (isWithin(path, f.codex)) return { section: "codex" };
    if (isWithin(path, f.research) || isWithin(path, f.laboratory)) return { section: "notes" };
    if (isView(path, project.settings)) return { section: "views" };
    const note = index?.notes.get(path);
    if (note && noteType(path, note.properties, project.settings) !== null && !isWithin(path, f.templates)) return { section: "codex" };
    return { section: "files", root: path.includes("/") ? path.slice(0, path.indexOf("/")) : "" };
  }

  /** Opens a note or file where it belongs, remembering where we were; `beside` opens it in a pane. */
  function open(path: string, beside = false) {
    const target = sectionOf(path);
    // A chapter's folder note stands for the chapter.
    let shown = path;
    if (target.section === "manuscript" && isMarkdown(path) && folderNotePath(dirname(path)) === path) shown = dirname(path);
    if (beside) {
      openBeside(shown);
      return;
    }
    if (target.section === section && opened[section] === shown && (target.root ?? filesRoot) === filesRoot) return;
    previous = [...previous, here()];
    if (target.root !== undefined) filesRoot = target.root;
    opened[target.section] = shown;
    section = target.section;
    byLink = true;
  }

  /**
   * A new note for a thought not to lose, named by the day and the time and opened at once. They
   * gather in one folder of the Laboratory, to be sorted out later; on a phone it is one tap away.
   */
  async function quickNote() {
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}`;
    const path = await project.createNote(join(project.settings.folders.laboratory, t("quick.folder")), t("quick.name", { date: stamp }));
    await reload();
    searching = false;
    open(path);
  }

  /** Kept for link suggestions and for telling typed notes apart; refreshed after reloads. */
  let index = $state.raw<NoteIndex | null>(null);
  /** The names of the Story Bible the editors underline; rebuilt with the index. */
  let names: NameMatcher | null = null;
  /** The words the spelling checker leaves alone: those names and the novel's own words. */
  let known: Set<string> | null = null;
  // On a touch screen the panels over the text also open with a swipe from the edge.
  $effect(() =>
    edgeSwipe(document, {
      active: () => viewport.touch && !besideText() && panels && !fullscreen,
      isOpen: (side) => layout[side],
      toggle: (side) => toggle(side),
    }),
  );
  $effect(() => {
    void rev;
    void project.index().then((i) => {
      index = i;
      const found = bibleNames(i, project.settings);
      names = new NameMatcher(found);
      known = knownWords(found, project.settings.dictionary);
      window.dispatchEvent(new Event(NAMES_EVENT));
    });
  });
  $effect(() => {
    void app.settings.namedNotes;
    window.dispatchEvent(new Event(NAMES_EVENT));
  });

  const suggestionCache = new Map<string, LinkSuggestion[]>();
  let suggestionRev = -1;

  function suggestions(from: string): LinkSuggestion[] {
    if (suggestionRev !== rev) {
      suggestionCache.clear();
      suggestionRev = rev;
    }
    const cached = suggestionCache.get(from);
    if (cached) return cached;
    const files = project.files;
    const out: LinkSuggestion[] = [];
    for (const path of files) {
      if (path === from || path.startsWith(project.settings.folders.templates + "/")) continue;
      const target = linkTarget(path, from, files);
      const type = index?.notes.get(path) ? noteType(path, index.notes.get(path)!.properties, project.settings) : null;
      const detail = type && project.settings.types[type] ? `${project.settings.types[type].icon} ${project.settings.types[type].name}` : dirname(path) || basename(path);
      out.push({ target, detail, type: type ?? undefined });
      for (const alias of index?.notes.get(path)?.aliases ?? []) out.push({ target, alias, type: type ?? undefined });
    }
    suggestionCache.set(from, out);
    return out;
  }

  /** The note a link reaches: by name, or by an alias only that note has. */
  function linked(target: string, from: string): string | null {
    const files = project.files;
    return resolveLink(target, from, files) ?? resolveAlias(target, from, files, (p) => index?.notes.get(p)?.aliases ?? []);
  }

  /** The menu of the link last clicked, with its preview. */
  let linkMenu = $state<LinkMenuRequest | null>(null);

  // Images shown in the editors, read once per file; a file changed on disk shows after a reload.
  const imageUrls = new Map<string, Promise<string | null>>();
  function imageUrl(target: string, wiki: boolean, from: string): Promise<string | null> {
    const path = wiki ? resolveLink(target.split("#")[0], from, project.files) : resolveImagePath(target, from, project.files);
    if (!path) return Promise.resolve(!wiki && /^https?:\/\//i.test(target) ? target : null);
    let url = imageUrls.get(path);
    if (!url) {
      url = project.fs
        .readBytes(path)
        .then((bytes) => URL.createObjectURL(new Blob([bytes as BlobPart], { type: imageMime(path) })))
        .catch(() => null);
      imageUrls.set(path, url);
    }
    return url;
  }

  provideNavigator({
    open,
    reload,
    imageUrl,
    calendar() {
      void rev;
      return calendarOf(project.settings);
    },
    aliasOwner(alias, from) {
      const wanted = alias.trim().toLowerCase();
      if (!wanted) return null;
      for (const path of project.files) {
        if (path === from || !isMarkdown(path) || isWithin(path, project.settings.folders.templates)) continue;
        const name = basename(path).replace(/\.md$/i, "");
        const aliases = index?.notes.get(path)?.aliases ?? [];
        if (name.toLowerCase() === wanted || aliases.some((a) => a.toLowerCase() === wanted)) return path;
      }
      return null;
    },
    links: (from) => ({
      gamebook: gamebookLinks(from),
      open(target, beside) {
        const path = linked(target, from);
        if (path) open(path, beside);
      },
      resolves: (target) => linked(target, from) !== null,
      suggestions: () => suggestions(from),
      aliasOf(name) {
        const path = resolveAlias(name, from, project.files, (p) => index?.notes.get(p)?.aliases ?? []);
        return path ? linkTarget(path, from, project.files) : null;
      },
      choose(target, at, edit) {
        linkMenu = { target, from, path: linked(target, from), x: at.x, y: at.y, edit };
      },
      names: () => (app.settings.namedNotes && names ? { matcher: names, own: from } : null),
      knownWords: () => known,
      named(found, at, link) {
        const target = linkTarget(found.path, from, project.files);
        linkMenu = { target, from, path: found.path, x: at.x, y: at.y, edit: () => {}, named: { name: found.name, link: () => link(target) } };
      },
      async note(target) {
        const path = resolveLink(target, from, project.files.filter(isMarkdown));
        return path ? project.readBody(path) : null;
      },
      images: {
        url: (target, wiki) => imageUrl(target, wiki, from),
        async add(data, name) {
          const path = await project.addAttachment(name, data);
          suggestionCache.clear();
          return linkTarget(path, from, project.files);
        },
        async download(url) {
          let bytes: Uint8Array;
          if (project.fs instanceof TauriFs) {
            const { invoke } = await import("@tauri-apps/api/core");
            bytes = new Uint8Array(await invoke<ArrayBuffer>("download_url", { url }));
          } else {
            // A browser can fetch only from sites that allow it.
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            bytes = new Uint8Array(await response.arrayBuffer());
          }
          const kind = sniffImage(bytes);
          if (!kind) throw new Error(t("image.notImage"));
          const path = await project.addAttachment(nameFromUrl(url, kind.ext), bytes);
          suggestionCache.clear();
          return linkTarget(path, from, project.files);
        },
        labels: {
          small: t("image.small"),
          medium: t("image.medium"),
          large: t("image.large"),
          original: t("image.original"),
          left: t("image.left"),
          center: t("image.center"),
          right: t("image.right"),
          missing: t("image.missing"),
          pasted: t("image.pasted"),
          download: t("image.download"),
          downloadFailed: t("image.downloadFailed"),
        },
      },
    }),
  });

  /** In a gamebook, the window that asks for a new paragraph, and what to do with it. */
  let newParagraph = $state<{ from: string; title: string; hidden: boolean; insert: (choice: ParagraphChoice) => void } | null>(null);
  let gamebookError = $state("");

  /** References between paragraphs, for an editor showing a paragraph of a gamebook; undefined elsewhere. */
  function gamebookLinks(from: string): GamebookLinks | undefined {
    if (!project.settings.gamebook.enabled || !isWithin(from, project.settings.folders.manuscript)) return undefined;
    const scope = dirname(from);
    const book = () => (index ? gamebookOf(index, project.settings) : null);
    const choice = (x: { title: string; number: number; empty: boolean }): ParagraphChoice => ({ title: x.title, number: x.number, empty: x.empty });
    const hide = async (c: ParagraphChoice) => {
      await flushAll(project);
      await project.addToParagraphList(from, KEYS.hidden, hiddenReference(c.title, c.number));
      await documents(project).refreshAll();
      await reload();
    };
    return {
      paragraphs: () => (book()?.inScope(scope) ?? []).map(choice),
      firstFree: () => book()?.firstFreeNumber(scope) ?? 1,
      async create(title) {
        const made = await project.createParagraph(scope, title, { numberType: "free" });
        await reload();
        return { title: made.title, number: made.number, empty: true };
      },
      hide,
      ask(title, hidden, insert) {
        newParagraph = { from, title, hidden, insert };
      },
      failed(e) {
        gamebookError = failure(e);
      },
      labels: {
        create: (title, n) => t("gamebook.complete.create", { title, n }),
        createDetail: t("gamebook.complete.createDetail"),
        more: (title) => (title ? t("gamebook.complete.more", { title }) : t("gamebook.complete.moreEmpty")),
        moreDetail: t("gamebook.complete.moreDetail"),
      },
      italian: project.settings.language.toLowerCase().startsWith("it"),
    };
  }

  /** Closes the project: what was typed is written, and a backup is made if the settings ask. */
  let closing = false;
  async function close() {
    if (closing) return;
    closing = true;
    try {
      await flushAll(project);
      await flushSessions();
    } catch {
      // The editors keep trying to write as they close.
    }
    await syncBeforeClosing(project);
    await backupOnClose(project);
    onClose();
  }

  /** The search opened from the section bar, over the section. */
  let searching = $state(false);
  /** On a phone: the toolbars of the manuscript, hidden while reading, are out. */
  let tools = $state(false);
  $effect(() => {
    if (tools) document.documentElement.dataset.tools = "open";
    else delete document.documentElement.dataset.tools;
  });
  /** The search was opened to choose what a new pane shows. */
  let searchingBeside = $state(false);
  /** The drawer shows the search, or find and replace across the project. */
  let replacing = $state(false);
  let showTrash = $state(false);

  /** Sections that can have panes beside them; the others use the whole width. */
  const withPanes = $derived(["manuscript", "codex", "notes", "files", "views"].includes(section));
  const showPanes = $derived(withPanes && panes.list.length > 0);

  /** The item the section shows, for swapping it with a pane. */
  function mainItem(): string | null {
    if (!withPanes) return null;
    const path = opened[section] ?? null;
    if (path && section === "views" && !project.views.includes(path)) return null;
    return path;
  }

  function swap(pane: Pane) {
    const main = mainItem();
    const item = pane.path;
    if (main) setPanePath(pane.id, main);
    else closePane(pane.id);
    open(item);
    panes.focus = null;
  }

  /** The cursor moves into a pane, or back to the section, as with Alt+Cmd+arrows. */
  function focusPane(id: number | null) {
    let el: HTMLElement | null;
    if (id === null) el = lastMain?.isConnected ? lastMain : document.querySelector<HTMLElement>(".content .cm-content:not(.pane .cm-content)");
    // A pane without text, such as a view, takes the cursor itself.
    else el = document.querySelector<HTMLElement>(`.pane[data-pane="${id}"] .cm-content`) ?? document.querySelector<HTMLElement>(`.pane[data-pane="${id}"]`);
    panes.focus = id;
    el?.focus();
  }

  /** The last element of the section that had the cursor, to go back to it from a pane. */
  let lastMain: HTMLElement | null = null;

  /** A click or the cursor in a pane makes it the focused one; in the section, none is. */
  function track(e: Event) {
    const el = e.target as HTMLElement | null;
    if (!el?.closest) return;
    const pane = el.closest<HTMLElement>(".pane[data-pane]");
    if (pane) {
      panes.focus = Number(pane.dataset.pane);
      return;
    }
    // The side panel shows the focused item, and the dialogs float over everything.
    if (el.closest("aside.side, .search-drawer, nav, .menu, [role=dialog]")) return;
    panes.focus = null;
    if (e.type === "focusin") lastMain = el;
  }

  /** Cmd/Ctrl with + or - changes the size of the text, with 0 restores it. */
  function onKey(e: KeyboardEvent) {
    if (searching && e.key === "Escape") {
      searching = false;
      return;
    }
    if (!(e.metaKey || e.ctrlKey)) return;
    // Cmd+W closes the pane with the cursor, or the project (on the Mac it comes from the
    // menu, see onMount). A browser keeps Cmd+W for itself, so Alt+Cmd+W does the same everywhere.
    if (!e.shiftKey && (e.code === "KeyW" || e.key.toLowerCase() === "w")) {
      e.preventDefault();
      closeFocused();
      return;
    }
    if (withPanes && paneKey(e)) {
      e.preventDefault();
      return;
    }
    // Alt+Cmd/Ctrl+F opens find and replace across the project.
    if (e.altKey && !e.shiftKey && e.code === "KeyF") {
      e.preventDefault();
      searchingBeside = false;
      searching = !(searching && replacing);
      replacing = true;
      return;
    }
    if (e.altKey) return;
    // Cmd/Ctrl+Shift+F opens the search, as in Obsidian.
    if (e.shiftKey && e.key.toLowerCase() === "f") {
      e.preventDefault();
      searchingBeside = false;
      searching = !(searching && !replacing);
      replacing = false;
      return;
    }
    const step = e.key === "+" || e.key === "=" ? 1 : e.key === "-" || e.key === "_" ? -1 : e.key === "0" ? 0 : null;
    if (step === null) return;
    e.preventDefault();
    zoom(step);
  }
  /** The pane shortcuts; true when `e` was one. */
  function paneKey(e: KeyboardEvent): boolean {
    // Cmd+\ opens a new pane, choosing what it shows with the search; with Alt it swaps.
    if (e.code === "Backslash" || e.key === "\\") {
      const pane = focusedPane() ?? panes.list.at(-1);
      if (e.altKey) {
        if (pane) swap(pane);
      } else {
        searchingBeside = true;
        replacing = false;
        searching = true;
      }
      return true;
    }
    // Alt+Cmd+arrows move the cursor among the section and the panes.
    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && panes.list.length) {
      const order = [null, ...panes.list.map((p) => p.id)];
      const at = Math.max(0, order.indexOf(panes.focus));
      const next = order[Math.min(order.length - 1, Math.max(0, at + (e.key === "ArrowLeft" ? -1 : 1)))];
      focusPane(next);
      return true;
    }
    return false;
  }

  /** Cmd+W: closes the pane with the cursor or, with the cursor elsewhere, the project. */
  function closeFocused() {
    const pane = withPanes ? focusedPane() : null;
    if (pane) {
      closePane(pane.id);
      focusPane(null);
    } else void close();
  }

  /** Something is being dragged: the right edge takes it to open it beside. */
  let dragActive = $state(false);
  let dropOver = $state(false);

  function dropBeside(e: DragEvent) {
    e.preventDefault();
    const path = e.dataTransfer?.getData("text/plain") ?? "";
    dragActive = dropOver = false;
    if (project.files.includes(path) || project.folders.includes(path)) open(path, true);
  }

  let fullscreen = $state(false);
  /** Bumped whenever files change on disk, so open scenes can reload. */
  let diskRev = $state(0);
  /** Bumped after the project reloads, so views read the new tree. */
  let rev = $state(0);
  const novelTitle = $derived.by(() => {
    void rev;
    return project.settings.title;
  });

  async function reload() {
    await project.reload();
    for (const url of imageUrls.values()) void url.then((u) => u?.startsWith("blob:") && URL.revokeObjectURL(u));
    imageUrls.clear();
    rev++;
  }

  onMount(() => startPresence(project));
  onMount(() => longPress());
  onMount(() =>
    startAutoSync(project, async () => {
      await reload();
      diskRev++;
    }),
  );

  // A side panel open over the text closes when the writer touches the text or the bars,
  // presses Esc, or picks an item in the tree to open it.
  onMount(() => {
    const down = (event: PointerEvent) => {
      if (besideText() || !(layout.left || layout.right)) return;
      const target = event.target as Element | null;
      if (target?.closest(".panel-left, .panel-right, .panel-toggle, [role='dialog'], [role='menu']")) return;
      closeOverlays();
    };
    const picked = (event: MouseEvent) => {
      if (besideText() || !layout.left) return;
      const target = event.target as Element | null;
      if (target?.closest(".panel-left [role='treeitem'] > .row, .panel-left button.type")) setTimeout(closeOverlays, 0);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !besideText() && (layout.left || layout.right)) closeOverlays();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("click", picked);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("click", picked);
      document.removeEventListener("keydown", key);
    };
  });
  // The look this computer keeps for this novel, if it has one of its own.
  onMount(() => {
    openLook(onDisk(project.fs) ? project.id : "sample");
    return () => openLook("");
  });

  // The panes of this project, as they were left; they follow renamed items and close with
  // deleted ones, and what is typed in them is written before files move.
  onMount(() => {
    loadPanes(projectKey(project.fs));
    project.beforeMove = () => flushAll(project);
    project.onMoved = followMoves;
    return () => {
      project.beforeMove = null;
      project.onMoved = null;
    };
  });
  $effect(() => {
    void rev;
    const files = new Set(project.files);
    const folders = new Set(project.folders);
    dropMissing((path) => files.has(path) || folders.has(path));
  });

  // On the Mac the menu takes Cmd+W before the page sees it, and sends it here.
  onMount(() => {
    let unlisten: (() => void) | undefined;
    let stopped = false;
    if (project.fs instanceof TauriFs) {
      void import("@tauri-apps/api/event").then(({ listen }) =>
        listen("close-pane", () => closeFocused()).then((u) => {
          if (stopped) u();
          else unlisten = u;
        }),
      );
    }
    return () => {
      stopped = true;
      unlisten?.();
    };
  });
  onMount(() => startSessions(project));
  onMount(() => startTimedBackups(project, () => flushAll(project)));

  /** Copies made by a sync service, shown above the sections until settled. */
  const conflicts = $derived.by(() => {
    void rev;
    return project.conflicts;
  });
  let showConflicts = $state(false);
  let showCorrected = $state(false);
  let showNames = $state(false);
  let showSync = $state(false);
  /** A dot on the cloud: a sync running, or one that needs the writer. */
  const syncMark = $derived(syncStatus.phase ? "running" : syncStatus.error ? "error" : syncStatus.needsTap ? "tap" : undefined);

  /**
   * On a phone, reading: the bar at the top slips away while the text scrolls down and comes
   * back as soon as it scrolls up, as in Safari.
   */
  let tucked = $state(false);
  $effect(() => {
    if (tucked) document.documentElement.dataset.tucked = "";
    else delete document.documentElement.dataset.tucked;
    return () => delete document.documentElement.dataset.tucked;
  });
  const lastScroll = new WeakMap<EventTarget, number>();
  function scrolled(e: Event) {
    const el = e.target as HTMLElement;
    if (!(el instanceof HTMLElement)) return;
    const reading = viewport.width === "narrow" && viewport.touch && !viewport.keyboard && !tools;
    const top = el.scrollTop;
    const before = lastScroll.get(el) ?? top;
    lastScroll.set(el, top);
    if (!reading || top < 40) {
      tucked = false;
      return;
    }
    if (top - before > 6) tucked = true;
    else if (before - top > 6) tucked = false;
  }

  // In a browser the folder is looked at every few seconds instead.
  onMount(() => {
    if (!(project.fs instanceof BrowserFs)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = project.fs.watch(() => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await reload();
        diskRev++;
      }, 300);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  });

  onMount(() => {
    if (!(project.fs instanceof TauriFs)) return;
    const fs = project.fs;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unlisten: (() => void) | undefined;
    (async () => {
      const { invoke } = await import("@tauri-apps/api/core");
      const { listen } = await import("@tauri-apps/api/event");
      await invoke("watch_project", { root: fs.root });
      unlisten = await listen<string[]>("project-changed", (event) => {
        const relevant = event.payload.some(
          (p) => !p.startsWith(".dante/") && p !== EXPORT_FOLDER && !p.startsWith(`${EXPORT_FOLDER}/`) && !p.includes(".dante-tmp") && !p.includes(".dante-move-"),
        );
        if (!relevant) return;
        clearTimeout(timer);
        timer = setTimeout(async () => {
          await reload();
          diskRev++;
        }, 300);
      });
    })();
    return () => {
      clearTimeout(timer);
      unlisten?.();
    };
  });
</script>

<svelte:window
  onkeydown={onKey}
  ondragstart={(e) => {
    // Only a note or a folder can be opened beside, not a property being put in order.
    const path = e.dataTransfer?.getData("text/plain") ?? "";
    dragActive = project.files.includes(path) || project.folders.includes(path);
  }}
  ondragend={() => (dragActive = dropOver = false)}
  ondrop={() => (dragActive = dropOver = false)}
/>

{#if askName}
  <Dialog label={t("name.title")} onClose={() => answerName("")} width={440}>
    <form
      class="ask-name"
      onsubmit={(e) => {
        e.preventDefault();
        answerName(nameTyped);
      }}
    >
      <h2>{t("name.title")}</h2>
      <p>{t("name.why")}</p>
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={nameTyped} aria-label={t("settings.userName")} placeholder={t("settings.userName")} autofocus />
      <fieldset class="ask-view">
        <legend>{t("essential.ask")}</legend>
        <label class="check"><input type="radio" name="start-view" bind:group={startEssential} value={false} /> {t("essential.full")}</label>
        <label class="check"><input type="radio" name="start-view" bind:group={startEssential} value={true} /> {t("essential.only")}</label>
        <p>{t("essential.askHint")}</p>
      </fieldset>
      <div class="ask-actions">
        <button type="button" onclick={() => answerName("")}>{t("name.later")}</button>
        <button type="submit" class="primary" disabled={!nameTyped.trim()}>{t("name.save")}</button>
      </div>
    </form>
  </Dialog>
{/if}

{#if showTrash}
  <TrashDialog
    {project}
    onClose={() => (showTrash = false)}
    onRestored={async () => {
      await reload();
      diskRev++;
    }}
  />
{/if}

{#if showSync}
  <SyncDialog
    {project}
    onClose={() => (showSync = false)}
    onSynced={async () => {
      await reload();
      diskRev++;
    }}
    {onOpenProject}
  />
{/if}

{#if showCorrected}
  {#await import("./CorrectedDialog.svelte") then { default: CorrectedDialog }}
    <CorrectedDialog
      {project}
      onClose={() => (showCorrected = false)}
      onDone={async () => {
        await reload();
        diskRev++;
      }}
    />
  {/await}
{/if}

{#if showNames || namesFound.afterImport}
  <NamesDialog
    {project}
    quiet={!showNames}
    onOpen={open}
    onClose={() => {
      showNames = false;
      namesFound.afterImport = false;
    }}
    onDone={async () => {
      await reload();
      diskRev++;
    }}
  />
{/if}

{#if showConflicts && conflicts.length}
  <ConflictsDialog
    {project}
    {conflicts}
    onClose={() => (showConflicts = false)}
    onResolved={async () => {
      await reload();
      diskRev++;
    }}
  />
{/if}

<div class="workspace" class:fullscreen>
  {#if !fullscreen}
    <nav aria-label={t("nav.sections")} class:wide={layout.wideNav}>
      {#snippet item(id: string, icon: IconName, label: string, pressed: boolean | undefined, onclick: () => void, tip = label)}
        <button
          class="section"
          aria-pressed={pressed}
          aria-label={label}
          data-tip={tip}
          data-tip-side="right"
          data-section={id}
          data-sync={id === "sync" || id === "more" ? syncMark : undefined}
          {onclick}
        >
          <span class="icon" aria-hidden="true"><Icon name={icon} size={20} /></span>
          {#if layout.wideNav}<span class="label">{label}</span>{/if}
        </button>
      {/snippet}
      {@render item("search", "search", t("side.search"), searching, () => (searching = !searching), t("tip.search"))}
      <hr />
      {#each inBar as s (s.id)}
        {@render item(s.id, s.id, t(`section.${s.id}` as MessageKey), section === s.id && !searching, () => { searching = false; go(s.id); }, t(`tip.section.${s.id}` as MessageKey))}
      {/each}
      <div class="spacer"></div>
      {@render item("help", "help", t("help.title"), help.open, () => openHelp(), t("tip.help"))}
      <!-- In the essential view the cloud shows when it has something to say. -->
      {#if !app.settings.essential || syncMark}{@render item("sync", "cloud", t("sync.title"), showSync, () => (showSync = true), t("tip.sync"))}{/if}
      {#if !app.settings.essential}{@render item("trash", "trash", t("trash.title"), showTrash, () => (showTrash = true), t("tip.trash"))}{/if}
      {@render item("settings", "settings", t("section.settings"), section === "settings", () => go("settings"), t("tip.section.settings"))}
      {@render item("close", "close", t("app.close"), undefined, close, t("tip.close"))}
      {#if !app.settings.essential}{@render item("names", layout.wideNav ? "hideNames" : "showNames", t(layout.wideNav ? "nav.hideNames" : "nav.showNames"), undefined, () => toggle("wideNav"))}{/if}
      {@render item("more", "more", t("toolbar.more"), moreSheet || MORE.includes(section) || section === "settings", () => (moreSheet = !moreSheet))}
    </nav>
    {#if moreSheet}
      <!-- On a phone: the sections that do not fit the bar at the bottom. -->
      <div class="more-backdrop" role="presentation" onmousedown={() => (moreSheet = false)}></div>
      <div class="more-sheet" role="dialog" aria-label={t("toolbar.more")}>
        {#snippet entry(icon: IconName, label: string, onclick: () => void)}
          <button
            onclick={() => {
              moreSheet = false;
              onclick();
            }}><Icon name={icon} size={20} /><span>{label}</span></button
          >
        {/snippet}
        {#each inBar.filter((s) => MORE.includes(s.id)) as s (s.id)}
          {@render entry(s.id, t(`section.${s.id}` as MessageKey), () => {
            searching = false;
            go(s.id);
          })}
        {/each}
        {@render entry("notes", t("quick.new"), () => void quickNote())}
        {@render entry("help", t("help.title"), () => openHelp())}
        {@render entry("cloud", t("sync.title"), () => (showSync = true))}
        {@render entry("trash", t("trash.title"), () => (showTrash = true))}
        {@render entry("settings", t("section.settings"), () => go("settings"))}
        {@render entry("close", t("app.close"), close)}
      </div>
    {/if}
  {/if}
  {#if searching && !fullscreen}
    <div class="search-backdrop" role="presentation" onmousedown={() => (searching = false)}></div>
    <div class="search-drawer" class:wide={layout.wideNav} role="dialog" aria-label={t("side.search")}>
      {#if !searchingBeside}
        <div class="drawer-tabs" role="tablist">
          <button role="tab" aria-selected={!replacing} onclick={() => (replacing = false)}>{t("search.tab")}</button>
          <button role="tab" aria-selected={replacing} title={t("tip.replace")} onclick={() => (replacing = true)}>{t("replace.tab")}</button>
        </div>
      {/if}
      {#if replacing && !searchingBeside}
        <ReplacePanel {project} version={rev} onOpened={() => (searching = false)} />
      {:else}
        {#key searchingBeside}
          <QuickSearch {project} version={rev} {diskRev} {commands} beside={searchingBeside} onOpened={() => (searching = false)} />
        {/key}
      {/if}
    </div>
  {/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="content" class:with-back={!fullscreen} onfocusin={track} onpointerdowncapture={track} onscrollcapture={scrolled}>
    {#if !fullscreen}
      <div class="back-bar" class:tucked>
        {#if panels}
          <button
            class="panel-toggle"
            aria-pressed={!layout.left}
            aria-label={t(layout.left ? "nav.hideLeft" : "nav.showLeft")}
            data-tip={t(layout.left ? "tip.hideLeft" : "tip.showLeft")}
            onclick={() => toggle("left")}>◧</button
          >
        {/if}
        {#if section !== "manuscript" || byLink}
          <button onclick={back}>‹ {t("nav.back")}</button>
        {/if}
        <h1 class="section-name">{section === "files" ? filesRoot || project.settings.title : t(`section.${section}`)}</h1>
        {#if conflicts.length}
          <button class="conflicts" title={t("tip.conflicts")} onclick={() => (showConflicts = true)}
            ><Icon name="warning" size={14} /> <span class="count">{conflicts.length}</span><span class="label"
              >{conflicts.length === 1 ? t("conflicts.one") : t("conflicts.many", { count: conflicts.length })}</span
            ></button
          >
        {/if}
        {#if recovered}
          <button class="conflicts" title={t(recovered === "undone" ? "moves.undoneTip" : "moves.completedTip")} onclick={() => (recovered = null)}
            >{t(recovered === "undone" ? "moves.undone" : "moves.completed")} ✕</button
          >
        {/if}
        <!-- What follows sits on the right edge, also on a phone where the novel's title is hidden. -->
        <span class="spacer"></span>
        {#if novelTitle}<span class="project-name">{novelTitle}</span>{/if}
        {#if section === "manuscript"}
          <button
            class="tools-toggle"
            aria-pressed={tools}
            aria-label={t(tools ? "nav.hideTools" : "nav.showTools")}
            onclick={() => (tools = !tools)}><Icon name="more" size={22} /></button
          >
        {/if}
        {#if panels}
          <button
            class="panel-toggle"
                        aria-pressed={!layout.right}
            aria-label={t(layout.right ? "nav.hideRight" : "nav.showRight")}
            data-tip={t(layout.right ? "tip.hideRight" : "tip.showRight")}
            onclick={() => toggle("right")}>◨</button
          >
        {/if}
      </div>
    {/if}
    {#if dragActive && withPanes}
      <div
        class="drop-beside"
        class:over={dropOver}
        role="region"
        aria-label={t("panes.dropHere")}
        ondragover={(e) => {
          e.preventDefault();
          dropOver = true;
        }}
        ondragleave={() => (dropOver = false)}
        ondrop={dropBeside}
      >
        <span>{t("panes.dropHere")}</span>
      </div>
    {/if}
    {#if section === "manuscript"}
      <ManuscriptView
        {project}
        {rev}
        {diskRev}
        onReload={reload}
        onDiskChange={() => diskRev++}
        bind:fullscreen
        reveal={opened.manuscript ?? null}
        onShow={(path) => (opened.manuscript = path)}
        beside={showPanes ? besidePanes : null}
        onGamebookChecks={() => {
          gamebookTab = "checks";
          go("gamebook");
        }}
      />
    {:else if section === "codex"}
      <CodexView onFindNames={() => (showNames = true)} {project} {rev} {diskRev} open={opened.codex ?? null} onShow={(path) => (opened.codex = path)} onReload={reload} beside={showPanes ? besidePanes : null} />
    {:else if section === "notes"}
      <FilesView
        {project}
        {rev}
        {diskRev}
        root={project.settings.folders.research}
        roots={[project.settings.folders.research, project.settings.folders.laboratory]}
        title={t("section.notes")}
        open={opened.notes ?? null}
        onShow={(path) => (opened.notes = path)}
        onReload={reload}
        beside={showPanes ? besidePanes : null}
      />
    {:else if section === "files"}
      {#key filesRoot}
        <FilesView
          {project}
          {rev}
          {diskRev}
          root={filesRoot}
          title={filesRoot || project.settings.title}
          open={opened.files ?? null}
          onShow={(path) => (opened.files = path)}
          onReload={reload}
          beside={showPanes ? besidePanes : null}
        />
      {/key}
    {:else if section === "export"}
      {#await import("./ExportView.svelte") then { default: ExportView }}<ExportView {project} onSaved={reload} onBringBack={() => (showCorrected = true)} />{/await}
    {:else if section === "settings"}
      {#await import("./SettingsView.svelte") then { default: SettingsView }}<SettingsView {project} onSaved={reload} onGo={go} {onOpenProject} />{/await}
    {:else if section === "gamebook"}
      {#await import("./GamebookView.svelte") then { default: GamebookView }}<GamebookView {project} {rev} {diskRev} bind:tab={gamebookTab} />{/await}
    {:else if section === "stats"}
      {#await import("./StatsView.svelte") then { default: StatsView }}<StatsView {project} {rev} {diskRev} onSaved={reload} />{/await}
    {:else if section === "views"}
      <div class="with-panes" class:on={showPanes}>
        <ViewsView {project} {rev} {diskRev} open={opened.views ?? null} onShow={(path) => (opened.views = path)} onReload={reload} />
        {#if showPanes}{@render besidePanes()}{/if}
      </div>
    {/if}
  </div>
</div>

{#if linkMenu}
  {#key linkMenu}
    <LinkMenu
      {project}
      {diskRev}
      request={linkMenu}
      onOpen={(path, beside) => {
        linkMenu = null;
        open(path, beside);
      }}
      onCreated={async (path) => {
        linkMenu = null;
        await reload();
        open(path, true);
      }}
      onClose={() => (linkMenu = null)}
    />
  {/key}
{/if}

{#if newParagraph}
  {@const request = newParagraph}
  {@const book = index ? gamebookOf(index, project.settings) : null}
  <NewParagraphDialog
    title={request.title}
    hidden={request.hidden}
    paragraphs={(book?.inScope(dirname(request.from)) ?? []).map((x) => ({ title: x.title, number: x.number, empty: x.empty }))}
    firstFree={book?.firstFreeNumber(dirname(request.from)) ?? 1}
    onCreate={async (title, spec, hidden) => {
      const made = await project.createParagraph(dirname(request.from), title, spec);
      const choice = { title: made.title, number: made.number, empty: true };
      if (hidden) {
        await flushAll(project);
        await project.addToParagraphList(request.from, KEYS.hidden, hiddenReference(made.title, made.number));
        await documents(project).refreshAll();
      } else request.insert(choice);
      await reload();
    }}
    onClose={() => (newParagraph = null)}
  />
{/if}
{#if gamebookError}
  <div class="gamebook-error" role="alert">
    <ErrorText text={gamebookError} />
    <button aria-label={t("linkMenu.close")} onclick={() => (gamebookError = "")}>×</button>
  </div>
{/if}

{#snippet besidePanes()}
  <PaneArea {project} {rev} {diskRev} onReload={reload} onOpenMain={(path) => open(path)} onSwap={swap} />
{/snippet}

<style>
  .ask-view {
    margin: 0;
    padding: 8px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .ask-view .check {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0;
    font-size: 13px;
  }
  .gamebook-error {
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 45;
    display: flex;
    gap: 8px;
    align-items: start;
    max-width: 420px;
    padding: 10px 12px;
    border: 1px solid var(--danger);
    border-radius: 8px;
    background: var(--bg);
    color: var(--danger);
    font-size: 13px;
  }
  .workspace {
    display: grid;
    grid-template-columns: auto 1fr;
    height: 100vh;
  }
  .workspace.fullscreen {
    grid-template-columns: 1fr;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 6px;
    background: var(--bg-panel);
    border-right: 1px solid var(--border);
  }
  nav.wide {
    width: 180px;
  }
  nav hr {
    width: 100%;
    margin: 2px 0;
    border: none;
    border-top: 1px solid var(--border);
  }
  .search-backdrop {
    position: fixed;
    inset: 0;
    z-index: 30;
  }
  .search-drawer {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 53px;
    z-index: 31;
    width: min(460px, calc(100vw - 80px));
    overflow: auto;
    padding: 12px;
    background: var(--bg-panel);
    border-right: 1px solid var(--border);
    box-shadow: 4px 0 16px rgba(0, 0, 0, 0.12);
  }
  .search-drawer.wide {
    left: 180px;
  }
  .drawer-tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 10px;
    border-bottom: 1px solid var(--border);
  }
  .drawer-tabs button {
    border: none;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    background: none;
    padding: 4px 10px;
    color: var(--text-muted);
  }
  .drawer-tabs button[aria-selected="true"] {
    color: var(--text);
    border-bottom-color: var(--accent);
  }
  .section {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 40px;
    height: 40px;
    border: 1px solid transparent;
    padding: 0;
  }
  nav.wide .section {
    width: 100%;
    padding-right: 10px;
  }
  .section[data-sync] .icon {
    position: relative;
  }
  .section[data-sync] .icon::after {
    content: "";
    position: absolute;
    top: -2px;
    right: 8px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }
  .section[data-sync="running"] .icon::after {
    animation: sync-pulse 1.2s ease-in-out infinite;
  }
  .section[data-sync="error"] .icon::after {
    background: var(--danger);
  }
  @keyframes sync-pulse {
    50% {
      opacity: 0.25;
    }
  }
  .section .icon {
    display: flex;
    justify-content: center;
    width: 38px;
    flex: none;
  }
  .section .label {
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .spacer {
    flex: 1;
  }
  .content {
    position: relative;
    min-width: 0;
    min-height: 0;
  }
  .drop-beside {
    position: absolute;
    top: 48px;
    right: 8px;
    bottom: 8px;
    z-index: 25;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    border: 2px dashed var(--accent);
    border-radius: 8px;
    background: var(--bg-panel);
    opacity: 0.85;
    color: var(--accent);
    font-size: 12px;
  }
  .drop-beside span {
    writing-mode: vertical-rl;
    pointer-events: none;
  }
  .drop-beside.over {
    width: 120px;
    opacity: 1;
  }
  .with-panes {
    height: 100%;
    min-height: 0;
  }
  .with-panes.on {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .content.with-back {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
  }
  .back-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 4px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-panel);
  }
  .section-name {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
  }
  .spacer {
    flex: 1;
  }
  .project-name {
    color: var(--text-muted);
    font-size: 13px;
  }
  .back-bar button {
    border: none;
    background: none;
    padding: 4px 8px;
    color: var(--accent);
  }
  .back-bar .conflicts {
    color: var(--danger);
    font-size: 13px;
  }
  .back-bar .panel-toggle {
    padding: 2px 6px;
    font-size: 16px;
    color: var(--text-muted);
  }
  .back-bar .panel-toggle[aria-pressed="true"] {
    color: var(--accent);
  }
  .tools-toggle {
    display: none;
  }
  .ask-name {
    display: grid;
    gap: 10px;
  }
  .ask-name h2 {
    margin: 0;
    font-size: 16px;
  }
  .ask-name p {
    margin: 0;
    font-size: 13px;
    color: var(--text-muted);
  }
  .ask-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
