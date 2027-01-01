<script lang="ts">
  import { EpubError } from "$lib/core/import/epub";
  import { edgeReveal } from "./edgeReveal.svelte";
  import { withShortcut } from "./formatLabels";
  import { keepInView } from "./keepInView";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import { projectKey } from "$lib/platform";
  import { onMount, tick, untrack, type Snippet } from "svelte";
  import { lastPlace, rememberPlace, type Level } from "./lastPlace";
  import { addBook } from "$lib/core/series";
  import { bookOf, booksOf, enclosing, flatten, firstChapter, GAMEBOOK_AFTER, GAMEBOOK_POSITION, headingInfo, mayHold, mustSayChapter, parentOf, scenesOf, type ManuscriptNode } from "$lib/core/manuscript";
  import { splitNote } from "$lib/core/frontmatter";
  import type { Lens } from "$lib/core/lenses";
  import { StaleUndoError, type Project, type StructureChange } from "$lib/core/project";
  import { app, appearance, t } from "$lib/state.svelte";
  import Icon from "./Icon.svelte";
  import { viewport } from "./viewport.svelte";
  import FormatBar from "./FormatBar.svelte";
  import ManuscriptToolbar from "./ManuscriptToolbar.svelte";
  import { isWithin, rebase } from "$lib/core/path";
  import PropertiesPanel from "./PropertiesPanel.svelte";
  import SidePanel from "./SidePanel.svelte";
  import BulkPropertyDialog from "./BulkPropertyDialog.svelte";
  import { columns, layout, width } from "./layout.svelte";
  import Resizer from "./Resizer.svelte";
  import { mark, markOnly } from "./folding.svelte";
  import { inTauri, TauriFs } from "$lib/tauriFs";
  import SceneBlock, { type SceneHandle } from "./SceneBlock.svelte";
  import TreeItem, { type DropPosition } from "./TreeItem.svelte";
  import { documents, flushAll } from "./documents.svelte";
  import type { BoxType } from "$lib/core/gamebook/boxes";
  import { scalar } from "$lib/core/gamebook/edit";
  import { dirname } from "$lib/core/path";
  import ShuffleDialog from "./ShuffleDialog.svelte";
  import TransferDialog from "./TransferDialog.svelte";
  import Dialog from "./Dialog.svelte";
  import NewParagraphDialog from "./NewParagraphDialog.svelte";
  import { panes } from "./panes.svelte";
  import { navigator } from "./navigation";
  import { names } from "./NamesDialog.svelte";
  import WordImport from "./WordImport.svelte";
  import StatusBar from "./StatusBar.svelte";
  import { textStats } from "$lib/core/stats";
  import { pickDocumentFile } from "./wordFile";
  import { readDocumentFile } from "$lib/core/import/any";
  import type { DocxContent } from "$lib/core/import/docx";
  import { sceneSize, treeMarks, type TreeMark } from "$lib/core/statistics";
  import type { NoteIndex } from "$lib/core/notes";
  import { gamebookMarks, gamebookOf } from "$lib/core/gamebook/marks";
  import { gameState, stateProperties } from "$lib/core/gamebook/check";
  import type { MessageKey } from "$lib/i18n";

  /** With touch there is no keyboard to press: menus leave out the shortcut in brackets. */
  const shortcutless = (label: string) => (viewport.touch ? label.replace(/\s*\([^)]*\)$/, "") : label);
  import { defaultBlankLines, defaultRoles, type BlankLines, type HeadingRole, type ImportedBook, type Mark } from "$lib/core/import/structure";

  interface Props {
    project: Project;
    rev: number;
    diskRev: number;
    fullscreen: boolean;
    onReload: () => Promise<void>;
    /** Tells open scenes to reload from disk. */
    onDiskChange: () => void;
    /** A scene or container to show, such as one a wikilink pointed to. */
    reveal: string | null;
    /** Called with the selected item, so the workspace can come back to it. */
    onShow: (path: string) => void;
    /** The panes beside the text, if any are open. */
    beside?: Snippet | null;
    /** In a gamebook, opens the checks of the whole book. */
    onGamebookChecks?: () => void;
  }
  let { project, rev, diskRev, fullscreen = $bindable(), onReload, onDiskChange, reveal, onShow, beside = null, onGamebookChecks }: Props = $props();

  // The novel opens where it was left on this computer.
  const placeKey = untrack(() => projectKey(project.fs));
  const leftAt = placeKey ? lastPlace(placeKey) : null;
  let level = $state<Level>(leftAt?.level ?? "chapter");
  let selected = $state<string | null>(leftAt?.selected ?? null);
  /** Scenes chosen together with Cmd/Ctrl+click, to merge them. */
  let chosen = $state<string[]>([]);
  let active = $state<string | null>(null);
  /** A chapter or part picked in the tree: the side panel shows it until a scene gets the cursor. */
  let picked = $state<string | null>(null);
  let treeList = $state<HTMLUListElement | null>(null);
  let raw = $state(false);
  let typewriter = $state(false);
  let focusMode = $state(false);
  let lens = $state<Lens | null>(null);
  let dragging = $state<string | null>(null);
  let error = $state("");
  let texts = $state<Record<string, string>>({});
  let localRev = $state(0);
  let pendingFocus: { path: string; at: "start" | "end" } | null = null;

  const editors = new Map<string, SceneHandle>();
  let page = $state<HTMLDivElement | null>(null);
  const nav = navigator();

  // Shows what the workspace asks for, once each time it asks.
  let revealed: string | null = null;
  $effect(() => {
    const target = reveal;
    if (!target || target === revealed) return;
    revealed = target;
    if (findIn(tree, target)) {
      selected = target;
      active = target;
      picked = target;
      void bringIntoView(target);
    }
  });

  /** The scene being read: the one over the upper part of the page, or the one with the cursor. */
  function sceneOnScreen(): string | null {
    const box = page?.getBoundingClientRect();
    if (box) {
      const line = box.top + Math.min(box.height / 3, 220);
      for (const el of page!.querySelectorAll<HTMLElement>("[data-scene]")) {
        const r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line && findIn(tree, el.dataset.scene!)) return el.dataset.scene!;
      }
    }
    return active ?? selected;
  }

  /** Opens the branches over the scene being read and scrolls the tree to it. */
  async function showInTree() {
    const path = sceneOnScreen();
    if (!path) return;
    mark(foldScope, flatten(tree).filter((n) => n.path !== path && isWithin(path, n.path)).map((n) => n.path), false);
    selected = path;
    active = path;
    await tick();
    treeList?.querySelector(`.row[data-path="${CSS.escape(path)}"]`)?.scrollIntoView({ block: "center" });
  }

  /**
   * Scrolls the text to an item picked in the tree and marks its scene, so the tree and the
   * text show the same place when a whole chapter, part or novel is on screen. The focus stays
   * in the tree, which the arrow keys keep moving through.
   */
  async function bringIntoView(path: string) {
    await tick();
    const node = findNode(path);
    const scene = node?.kind === "scene" ? node : node ? scenesOf(node)[0] : null;
    if (!scene) return;
    active = scene.path;
    await scrollToScene(scene.path);
  }

  /**
   * The editors only lay out the lines on screen and estimate the height of the others, so
   * the place of a scene far away changes while the text scrolls towards it. Jumping again
   * until it stays put lands on the scene even in a long novel.
   */
  async function scrollToScene(path: string) {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    let last = NaN;
    for (let i = 0; i < 20; i++) {
      // A pane beside the text can show the same scene: the one in the middle is the one wanted.
      const el = page?.querySelector(`[data-scene="${CSS.escape(path)}"]`);
      if (!el || active !== path) return;
      el.scrollIntoView({ block: "start" });
      await frame();
      await frame();
      const top = el.getBoundingClientRect().top;
      if (Math.abs(top - last) < 1) return;
      last = top;
    }
  }
  $effect(() => {
    if (selected) onShow(selected);
  });
  $effect(() => {
    if (placeKey && selected) rememberPlace(placeKey, { selected, level });
  });
  // The text scrolls to the scene left last time, unless a link asks for another place.
  onMount(() => {
    if (leftAt && !reveal && findIn(tree, leftAt.selected)) void bringIntoView(leftAt.selected);
  });
  // The scene sheets and the views beside follow the scene picked or written.
  $effect(() => {
    if (active && findNode(active)?.kind === "scene") panes.writing = active;
  });

  const foldScope = $derived(`${projectKey(project.fs)}|manuscript`);

  function containers(node: ManuscriptNode): string[] {
    return node.children.filter((c) => c.kind !== "scene").flatMap((c) => [c.path, ...containers(c)]);
  }

  const inspected = $derived(picked ?? active ?? selected);

  /** Bumped a moment after typing stops, so the links panel catches up with saved text. */
  let edits = $state(0);
  let editsTimer: ReturnType<typeof setTimeout> | undefined;
  function edited() {
    clearTimeout(editsTimer);
    editsTimer = setTimeout(() => edits++, 1500);
  }

  // `rev` and `localRev` change when the project reloads; the tree object is new then.
  const tree = $derived.by(() => {
    void rev;
    void localRev;
    return project.manuscript;
  });
  // The index of the notes, for the words, goals and stages shown in the tree.
  let noteIndex = $state.raw<NoteIndex | null>(null);
  $effect(() => {
    void rev;
    void localRev;
    void diskRev;
    void edits;
    void project.index().then((i) => (noteIndex = i));
  });
  /** What lengths and goals count: words, or characters with spaces included. */
  const unit = $derived(project.settings.goals.unit);
  /** Length of each text already counted, so typing in one scene counts only that one again. */
  const counted = new Map<string, { text: string; unit: string; words: number }>();
  function wordsOf(path: string, body: string): number {
    const text = texts[path] ?? body;
    const known = counted.get(path);
    if (known && known.text === text && known.unit === unit) return known.words;
    const words = sceneSize(text, unit);
    counted.set(path, { text, unit, words });
    return words;
  }
  const marks = $derived.by((): Map<string, TreeMark> => {
    void edits;
    void tree;
    void unit;
    return noteIndex ? treeMarks(tree, noteIndex, project.settings, wordsOf) : new Map();
  });
  /** In a gamebook: paragraphs in order of number, what is wrong with each, and the totals. */
  const gamebook = $derived.by(() => {
    void rev;
    return project.settings.gamebook.enabled;
  });
  const game = $derived.by(() => {
    void edits;
    void tree;
    if (!gamebook || !noteIndex) return null;
    const index = gamebookOf(noteIndex, project.settings);
    if (!index) return null;
    const found = gamebookMarks(index, project.settings);
    const issues = index.scopes().flatMap((s) => gameState(index, s, project.settings.gamebook.start, stateProperties(project.settings.gamebook.boxes)));
    return { ...found, issues: issues.filter((i) => i.kind !== "neverAsked").length };
  });
  /** What the status bar says of the gamebook: the problems, by kind. */
  const statusGamebook = $derived.by(() => {
    if (!game) return null;
    const counts = new Map<string, number>();
    for (const m of game.marks.values()) for (const w of m.warnings) counts.set(w, (counts.get(w) ?? 0) + 1);
    const parts = [...counts].map(([w, n]) => `${t(`gamebookView.warning.${w}` as MessageKey)}: ${n}`);
    if (game.issues) parts.push(`${t("gamebookView.state")}: ${game.issues}`);
    const problems = [...counts.values()].reduce((a, b) => a + b, 0) + game.issues;
    return { problems, details: parts.join("\n") || t("gamebookView.allGood"), onOpen: () => onGamebookChecks?.() };
  });
  /** The text selected in the scene with the cursor. */
  let selection = $state<{ path: string; text: string }>({ path: "", text: "" });
  const statusScene = $derived.by(() => {
    if (!active || !(active in texts)) return null;
    return { words: wordsOf(active, ""), goal: marks.get(active)?.goal ?? 0 };
  });
  const statusView = $derived.by(() => {
    const root = shownRoot;
    if (!root || root.kind === "scene") return null;
    const words = shownScenes.reduce((n, path) => n + wordsOf(path, ""), 0);
    const goal = root.kind === "manuscript" ? project.settings.goals.words : (marks.get(root.path)?.goal ?? 0);
    // A chapter of one scene: the same number is already there under Scene.
    if (!goal && shownScenes.length === 1 && shownScenes[0] === active) return null;
    const label = root.kind === "manuscript" ? t("level.novel") : root.kind === "book" ? root.title : (headingMap.get(root.path) ?? root.title).replace(/\n/g, " · ");
    return { label, words, goal };
  });
  const selectedWords = $derived.by(() => {
    if (selection.path !== active || !selection.text) return 0;
    const stats = textStats(selection.text);
    return unit === "characters" ? stats.characters : stats.words;
  });
  const headingMap = $derived.by(() => {
    void rev;
    void localRev;
    return new Map([...headingInfo(tree, project.settings)].map(([path, info]) => [path, info.text]));
  });
  /** Number and title apart, for an opening set as in a printed book. */
  const headingParts = $derived.by(() => {
    void rev;
    void localRev;
    return headingInfo(tree, project.settings);
  });

  // Start on the first scene, and fall back to it when the selection disappears.
  $effect(() => {
    const scenes = scenesOf(tree);
    if (selected === null || !scenes.length || !findIn(tree, selected)) selected = scenes[0]?.path ?? null;
    if (active !== null && !findIn(tree, active)) active = null;
    if (picked !== null && !findIn(tree, picked)) picked = null;
  });

  function findIn(node: ManuscriptNode, path: string): boolean {
    return node.path === path || node.children.some((c) => findIn(c, path));
  }

  /** What the editor shows: the selection widened to the chosen level. */
  const shownRoot = $derived.by((): ManuscriptNode | null => {
    if (!selected) return null;
    const node = findNode(selected);
    if (!node) return null;
    // In a series the whole novel is the book.
    if (level === "novel") return bookOf(tree, node.path) ?? tree;
    if (level === "scene") return node.kind === "scene" ? node : (scenesOf(node)[0] ?? node);
    const kinds: ManuscriptNode["kind"][] = level === "chapter" ? ["chapter", "prologue", "epilogue"] : ["part", "prologue", "epilogue"];
    return enclosing(tree, node.path, kinds) ?? (level === "part" ? enclosing(tree, node.path, ["chapter"]) : null) ?? node;
  });

  function findNode(path: string): ManuscriptNode | null {
    const walk = (n: ManuscriptNode): ManuscriptNode | null =>
      n.path === path ? n : n.children.reduce<ManuscriptNode | null>((found, c) => found ?? walk(c), null);
    return walk(tree);
  }

  type Item = { type: "heading"; path: string; text: string; number: string; title: string; kind: string } | { type: "scene"; node: ManuscriptNode };
  const items = $derived.by((): Item[] => {
    const root = shownRoot;
    if (!root) return [];
    if (root.kind === "scene") return [{ type: "scene", node: root }];
    const out: Item[] = [];
    const visit = (node: ManuscriptNode) => {
      if (node.kind !== "manuscript" && node.kind !== "scene") {
        const info = headingParts.get(node.path);
        out.push({ type: "heading", path: node.path, text: info?.text ?? node.title, number: info?.number ?? "", title: info?.title ?? "", kind: node.kind });
      }
      for (const child of node.children) {
        if (child.kind === "scene") out.push({ type: "scene", node: child });
        else visit(child);
      }
    };
    visit(root);
    return out;
  });
  /** Whether more than one scene is on screen, so the one being written is marked. */
  const manyScenes = $derived(items.filter((i) => i.type === "scene").length > 1);
  const shownScenes = $derived(items.filter((i) => i.type === "scene").map((i) => (i as { node: ManuscriptNode }).node.path));

  async function run(operation: () => Promise<string | void>, focus?: "start" | "end") {
    error = "";
    try {
      await flushAll(project);
      const result = await operation();
      localRev++;
      await onReload();
      if (typeof result === "string") {
        selected = result;
        if (focus) pendingFocus = { path: result, at: focus };
      }
      await tick();
      applyPendingFocus();
    } catch (e) {
      error = failure(e);
    }
  }

  /** The last move, split or merge, while Dante can still take it back. */
  let undoable = $state<StructureChange | null>(null);
  $effect(() => {
    void rev;
    void localRev;
    undoable = project.lastChange?.kind ?? null;
  });

  function undoChange() {
    if (!project.lastChange) return;
    let stale = false;
    void run(async () => {
      try {
        await project.undoLastChange();
      } catch (e) {
        if (!(e instanceof StaleUndoError)) throw e;
        stale = true;
      }
    }).then(() => {
      if (stale) error = t("undo.stale");
      onDiskChange();
    });
  }

  function register(path: string, handle: SceneHandle | null) {
    if (handle) {
      editors.set(path, handle);
      applyPendingFocus();
    } else {
      editors.delete(path);
    }
  }

  function applyPendingFocus() {
    if (pendingFocus && editors.has(pendingFocus.path)) {
      editors.get(pendingFocus.path)!.focus(pendingFocus.at);
      pendingFocus = null;
    }
  }

  // The scene's editor still holds the whole text: it takes the first part from the disk.
  function splitScene(path: string, before: string, after: string) {
    if (gamebook) return;
    editors.get(path)?.cancel();
    void run(() => project.splitScene(path, before, after, t("untitledScene")), "start").then(onDiskChange);
  }

  function splitChapter(path: string, before: string, after: string) {
    if (gamebook) return;
    editors.get(path)?.cancel();
    void run(() => project.splitChapter(path, before, after, t("untitled"), t("untitledScene")), "start").then(onDiskChange);
  }

  function leave(path: string, direction: "up" | "down"): boolean {
    const index = shownScenes.indexOf(path);
    const next = shownScenes[direction === "up" ? index - 1 : index + 1];
    if (!next || !editors.has(next)) return false;
    editors.get(next)!.focus(direction === "up" ? "end" : "start");
    return true;
  }

  function addAfter(path: string) {
    const parent = parentOf(tree, path);
    if (!parent) return;
    const index = parent.children.findIndex((c) => c.path === path);
    void run(() => project.createScene(parent.path, index + 1, t("untitledScene")), "start");
  }

  /** In a gamebook: the folder a paragraph made from the tree goes in, while its window is open. */
  let newParagraphIn = $state<string | null>(null);
  function openNewParagraph() {
    const index = noteIndex ? gamebookOf(noteIndex, project.settings) : null;
    const node = selected && index ? index.get(selected) : undefined;
    newParagraphIn = node?.scope ?? index?.scopes()[0] ?? tree.path;
  }

  /** In a gamebook: writes the graph note again and opens it. */
  async function openGraph() {
    const index = noteIndex ? gamebookOf(noteIndex, project.settings) : null;
    if (!index) return;
    const node = selected ? index.get(selected) : undefined;
    const scope = node?.scope ?? index.scopes()[0];
    if (scope === undefined) return;
    error = "";
    try {
      await flushAll(project);
      const path = await project.writeGamebookGraph(scope, t("gamebook.graph.intro"));
      await documents(project).refreshAll();
      nav?.open(path);
    } catch (e) {
      error = failure(e);
    }
  }

  /** In a gamebook: the folder whose numbers the shuffle window mixes, while it is open. */
  let shuffling = $state<string | null>(null);
  let shuffleMode = $state<"shuffle" | "reorder">("shuffle");
  function openShuffle(mode: "shuffle" | "reorder") {
    shuffleMode = mode;
    const index = noteIndex ? gamebookOf(noteIndex, project.settings) : null;
    if (!index) return;
    const node = selected ? index.get(selected) : undefined;
    shuffling = node?.scope ?? index.scopes()[0] ?? null;
  }

  /** In a gamebook: a page without a number (rules, an introduction), next to the selected paragraph's folder. */
  function newPage() {
    const node = selected ? findNode(selected) : null;
    newPageIn = node?.kind === "scene" ? dirname(node.path) : (node?.path ?? tree.path);
    newPageTitle = "";
  }

  /** The folder a new page is being named for; the title is asked first, as for a paragraph. */
  let newPageIn = $state<string | null>(null);
  let newPageTitle = $state("");

  function createPage() {
    const dir = newPageIn;
    const title = newPageTitle.trim() || t("gamebook.newPageTitle");
    newPageIn = null;
    if (dir !== null) void run(() => project.createPage(dir, title), "start");
  }

  /** New scene in the selected chapter, or right after the selected scene. */
  function newScene() {
    if (gamebook) return;
    const node = selected ? findNode(selected) : null;
    if (node && node.kind === "scene") return addAfter(node.path);
    const holder = firstChapter(node ?? booksOf(tree).at(-1) ?? tree);
    void run(() => project.createScene(holder.path, holder.children.length, t("untitledScene")), "start");
  }

  // A Word file added to the manuscript, with what the writer chose in its preview.
  let word = $state<{ content: DocxContent; fileName: string } | null>(null);
  let wordRoles = $state<Record<number, HeadingRole>>({});
  let wordBlanks = $state<BlankLines>(0);
  let wordMarks = $state<Record<number, Mark>>({});
  /** The part the book goes at the end of; "" for the end of the manuscript. */
  let wordInto = $state("");
  let wordContinues = $state(false);
  let wordBusy = $state(false);
  let wordError = $state("");
  const series = $derived.by(() => {
    void rev;
    return project.settings.structure.books;
  });
  /** Where an imported book can go: at the end of a book of the series, or of a part. */
  const topParts = $derived(series ? booksOf(tree).flatMap((b) => [b, ...b.children.filter((c) => c.kind === "part")]) : tree.children.filter((c) => c.kind === "part"));
  /** The last chapter of the manuscript, which the book's opening text can continue. */
  const lastChapter = $derived.by(() => {
    const all = (node: ManuscriptNode): ManuscriptNode[] => node.children.flatMap((c) => (c.kind === "scene" ? [] : [...(c.kind === "part" || c.kind === "book" ? [] : [c]), ...all(c)]));
    return all(bookOf(tree, wordInto || selected) ?? booksOf(tree).at(-1) ?? tree).at(-1) ?? null;
  });

  async function chooseWord() {
    error = "";
    let picked = "";
    try {
      const file = await pickDocumentFile(t("import.documents"));
      if (!file) return;
      picked = file.name;
      const content = await readDocumentFile(file.bytes, file.name, { note: t("import.note") });
      wordRoles = defaultRoles(content.blocks);
      wordBlanks = defaultBlankLines(content.blocks);
      wordMarks = {};
      wordInto = (bookOf(tree, selected) ?? booksOf(tree).at(-1))?.path ?? "";
      wordContinues = false;
      wordError = "";
      word = { content, fileName: file.name };
    } catch (e) {
      error = t("import.failed", { name: picked || t("import.documents"), message: e instanceof EpubError ? t(`epub.${e.reason}`) : e instanceof Error ? e.message : String(e) });
    }
  }

  async function importWord(book: ImportedBook) {
    wordBusy = true;
    wordError = "";
    try {
      await flushAll(project);
      await project.importBook(book, { into: wordInto || undefined, continueChapter: wordContinues && lastChapter ? lastChapter.path : undefined });
      localRev++;
      await onReload();
      word = null;
      names.afterImport = true;
    } catch (e) {
      wordError = failure(e);
    } finally {
      wordBusy = false;
    }
  }

  /** A new book at the end of the series, with a chapter and a scene. */
  async function newBook() {
    await run(async () => {
      const path = await addBook(project, t("series.newBook", { n: booksOf(tree).length + 1 }), { chapter: t("untitled"), scene: t("untitledScene") });
      return scenesOf(project.node(path))[0].path;
    }, "start");
  }

  function newContainer(kind: "chapter" | "part") {
    if (gamebook) return;
    const node = selected ? findNode(selected) : null;
    // In a series, in the book of the selection.
    const top = bookOf(tree, node?.path ?? null) ?? booksOf(tree).at(-1) ?? tree;
    let holder: ManuscriptNode = top;
    let index = top.children.length;
    if (kind === "part") {
      // A part goes after the top-level item holding the selection.
      const at = node ? top.children.findIndex((c) => findIn(c, node.path)) : -1;
      if (at >= 0) index = at + 1;
    } else if (node) {
      // A chapter goes after the selected one, in the same part; with a part (or a scene loose
      // in it) selected, at the end of that part.
      const chapter = enclosing(tree, node.path, ["chapter", "prologue", "epilogue"]);
      const part = enclosing(tree, node.path, ["part"]);
      if (chapter) {
        holder = parentOf(tree, chapter.path)!;
        index = holder.children.findIndex((c) => c.path === chapter.path) + 1;
      } else if (part) {
        holder = part;
        index = part.children.length;
      }
    }
    void run(async () => {
      if (kind === "part") {
        // A new part starts with a chapter, so its first scene is not loose in it.
        const part = await project.createContainer(holder.path, index, t("untitled"), "part");
        const chapter = await project.createContainer(part, 0, t("untitled"));
        return project.createScene(chapter, 0, t("untitledScene"));
      }
      const created = await project.createContainer(holder.path, index, t("untitled"), mustSayChapter(holder, project.settings) ? "chapter" : undefined);
      return project.createScene(created, 0, t("untitledScene"));
    }, "start");
  }

  /** In a gamebook, the values already given to a property in the book, for a box tied to it. */
  function boxValues(property: string): string[] {
    const book = noteIndex ? gamebookOf(noteIndex, project.settings) : null;
    const values = new Set<string>();
    for (const p of book?.all() ?? []) for (const v of p.lists[property] ?? []) if (v) values.add(v);
    return [...values].sort((a, b) => a.localeCompare(b));
  }

  /** In a gamebook, a box at the cursor; its value goes in the paragraph's property too, and an ending box marks it as an ending. */
  async function insertBox(type: BoxType, value: string) {
    const path = active;
    if (!path) return;
    editors.get(path)?.insertBox(type, value);
    if (!(type.property && value.trim()) && !type.ending) return;
    await run(async () => {
      if (type.property && value.trim()) await project.addToParagraphList(path, type.property, scalar(value));
      if (type.ending) await project.setParagraph(path, { ending: true });
      await documents(project).refreshAll();
    });
  }

  /** In a gamebook, puts a page that is not a paragraph before or after the paragraphs, in the tree and in the export. */
  async function placePage(path: string, position: "before" | "after") {
    menu = null;
    await run(() => project.setProperties(path, { [GAMEBOOK_POSITION]: position === "after" ? GAMEBOOK_AFTER : undefined }));
  }

  /**
   * Renames without moving the selection: paths inside a renamed chapter follow it.
   * `file` renames the file even when the item has a title of its own.
   */
  async function rename(path: string, title: string, file = false) {
    let renamed = path;
    const before = { selected, active, picked };
    // A scene or chapter with its own title keeps its file name: the title changes.
    const node = findNode(path);
    await run(async () => {
      if (!file && node && node.title !== node.fileTitle) await project.retitle(path, title);
      else renamed = await project.rename(path, title);
    });
    if (before.selected) selected = rebase(before.selected, path, renamed);
    if (before.active) active = rebase(before.active, path, renamed);
    if (before.picked) picked = rebase(before.picked, path, renamed);
  }

  let renamingHeading = $state<string | null>(null);
  let headingDraft = $state("");

  function startHeading(path: string) {
    headingDraft = findNode(path)?.title ?? "";
    renamingHeading = path;
  }

  function commitHeading(path: string) {
    if (renamingHeading !== path) return;
    renamingHeading = null;
    if (headingDraft.trim()) void rename(path, headingDraft);
  }

  function focusOnMount(el: HTMLInputElement) {
    el.focus();
    el.select();
  }

  function drop(target: string, position: DropPosition) {
    const source = dragging;
    dragging = null;
    // A paragraph's place comes from its number, not from where it is dragged.
    if (!source || source === target || gamebook) return;
    const targetNode = findNode(target);
    if (!targetNode) return;
    if (position === "inside" && targetNode.kind !== "scene") {
      if (!mayHold(targetNode, findNode(source), project.settings)) return;
      void run(() => project.move(source, target, targetNode.children.length));
      return;
    }
    const parent = parentOf(tree, target);
    if (!parent || !mayHold(parent, findNode(source), project.settings)) return;
    const siblings = parent.children.filter((c) => c.path !== source);
    const index = siblings.findIndex((c) => c.path === target) + (position === "after" ? 1 : 0);
    void run(() => project.move(source, parent.path, index));
  }

  /** The tree's right-click menu, and the item whose name it asked to edit. */
  let menu = $state<{ path: string; x: number; y: number } | null>(null);
  /** The toolbar's menu of what is used less often. */
  let moreOpen = $state(false);
  let renaming = $state<string | null>(null);

  function scenesIn(node: ManuscriptNode): number {
    return node.kind === "scene" ? 1 : node.children.reduce((n, c) => n + scenesIn(c), 0);
  }

  async function confirm(message: string): Promise<boolean> {
    try {
      const { ask } = await import("@tauri-apps/plugin-dialog");
      return await ask(message, { title: "Dante", kind: "warning", okLabel: t("tree.delete"), cancelLabel: t("tree.cancel") });
    } catch {
      return window.confirm(message);
    }
  }

  /** Cmd/Ctrl+click adds a scene to the chosen ones, or takes it away; a plain click starts over. */
  function choose(path: string, add: boolean) {
    if (!add || findNode(path)?.kind !== "scene") {
      chosen = [];
      return;
    }
    const start = chosen.length ? chosen : selected && findNode(selected)?.kind === "scene" ? [selected] : [];
    chosen = start.includes(path) ? start.filter((p) => p !== path) : [...start, path];
  }

  /** Joins the chosen scenes into the first of them; the others go to the trash. */
  async function merge() {
    menu = null;
    const paths = chosen;
    if (paths.length < 2) return;
    const conflicted = project.conflicts.find((c) => paths.includes(c.original));
    if (conflicted) {
      error = t("tree.mergeConflict", { title: findNode(conflicted.original)?.title ?? conflicted.original });
      return;
    }
    // run() writes what is typed in them first, so the joined text has it.
    chosen = [];
    await run(() => project.mergeScenes(paths));
    // The first scene's editor may be open: it takes the joined text.
    onDiskChange();
  }

  /** Moves the item to the project's .trash folder, after asking. */
  async function remove(path: string) {
    menu = null;
    const node = findNode(path);
    if (!node || node.kind === "manuscript") return;
    const label = (headingMap.get(path) ?? node.title).replace(/\n/g, " · ");
    const count = scenesIn(node);
    const message = node.kind === "scene"
      ? t("tree.deleteScene", { title: label })
      : count === 0 ? t("tree.deleteEmpty", { title: label })
      : count === 1 ? t("tree.deleteContainerOne", { title: label })
      : t("tree.deleteContainer", { title: label, count });
    if (!(await confirm(message))) return;
    for (const [p, e] of editors) if (p === path || p.startsWith(path + "/")) e.cancel();
    await run(async () => {
      await project.trash(path);
    });
  }

  /** What the Move to… or Copy to… window is sending elsewhere. */
  let transferring = $state<{ paths: string[]; mode: "move" | "copy" } | null>(null);

  /** The chosen scenes whose property is being set together. */
  let bulk = $state<string[] | null>(null);

  function startTransfer(path: string, mode: "move" | "copy") {
    menu = null;
    // On a chosen scene, the chosen scenes go together, in reading order.
    const paths = chosen.length > 1 && chosen.includes(path) ? scenesOf(tree).map((n) => n.path).filter((p) => chosen.includes(p)) : [path];
    transferring = { paths, mode };
  }

  async function transferred(results: string[]) {
    chosen = [];
    localRev++;
    await onReload();
    const first = results.find((r) => findNode(r));
    if (first) {
      selected = first;
      void bringIntoView(first);
    }
  }

  function moveBy(path: string, delta: number) {
    menu = null;
    if (gamebook) return;
    const parent = parentOf(tree, path);
    if (!parent) return;
    const index = parent.children.findIndex((c) => c.path === path) + delta;
    if (index < 0 || index >= parent.children.length) return;
    void run(() => project.move(path, parent.path, index)).then(() => focusRow(selected));
  }

  /**
   * Moving renames the file, so the tree draws the item again as a new row and the keyboard
   * focus is lost: the row is focused again, so Ctrl/Cmd+Alt+arrow can be pressed once more.
   */
  function focusRow(path: string | null) {
    if (!path || !treeList) return;
    for (const row of treeList.querySelectorAll<HTMLElement>(".row[data-path]")) {
      if (row.dataset.path === path) {
        row.focus();
        return;
      }
    }
  }

  function menuNewScene(path: string) {
    menu = null;
    const node = findNode(path);
    if (!node) return;
    if (node.kind === "scene") return addAfter(path);
    const holder = node.kind === "book" ? firstChapter(node) : node;
    void run(() => project.createScene(holder.path, holder.children.length, t("untitledScene")), "start");
  }

  function menuRename(path: string) {
    menu = null;
    renaming = null;
    // Set on the next tick, so asking twice for the same item still opens the field.
    void tick()
      .then(() => {
        renaming = path;
        return tick();
      })
      .then(() => (renaming = null));
  }

  /** The other view reads the files again, so what was just typed is written first. */
  async function toggleRaw() {
    await Promise.all([...editors.values()].map((e) => e.flush()));
    raw = !raw;
  }

  async function toggleFullscreen() {
    fullscreen = !fullscreen;
    edges.reset();
    try {
      if (inTauri()) {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        await getCurrentWindow().setFullscreen(fullscreen);
      } else if (fullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (!fullscreen && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Refused by the browser: panels are hidden but the window stays as it is.
    }
  }

  // In a browser Esc leaves full screen by itself, before the page sees it.
  $effect(() => {
    if (!fullscreen || inTauri()) return;
    const onChange = () => {
      if (!document.fullscreenElement) {
        fullscreen = false;
        edges.reset();
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  });

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape" && moreOpen) {
      moreOpen = false;
      return;
    }
    // Undo with the keyboard in the tree takes back the last move; in the text it stays the editor's.
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z" && undoable && treeList?.contains(document.activeElement)) {
      event.preventDefault();
      undoChange();
      return;
    }
    // Esc that closed something else first, such as the suggestions, stays there.
    if (event.key === "Escape" && fullscreen && !event.defaultPrevented && !menu) void toggleFullscreen();
  }

  // The window can leave full screen by itself, such as with the Mac's green button.
  $effect(() => {
    if (!fullscreen || !(project.fs instanceof TauriFs)) return;
    let stop: (() => void) | undefined;
    let stopped = false;
    void import("@tauri-apps/api/window").then(async ({ getCurrentWindow }) => {
      const win = getCurrentWindow();
      const unlisten = await win.onResized(async () => {
        if (!(await win.isFullscreen())) {
          fullscreen = false;
          edges.reset();
        }
      });
      if (stopped) unlisten();
      else stop = unlisten;
    });
    return () => {
      stopped = true;
      stop?.();
    };
  });

  // In full screen the bars and the panels come out when the mouse rests on their edge.
  const edges = edgeReveal(
    () => fullscreen,
    () => !!menu || moreOpen,
  );
  const edge = $derived(edges.edge);
  const { onMouseMove, enterEdge, leaveEdge } = edges;
</script>

<svelte:window onkeydown={onKey} onmousemove={onMouseMove} />

<div class="manuscript" class:fullscreen style:grid-template-columns={columns("manuscript", fullscreen ? 0 : 260, fullscreen ? 0 : 280, !!beside && !fullscreen)}>
  {#if !fullscreen && layout.left}<Resizer section="manuscript" side="left" usual={260} other={layout.right ? width("manuscript", "right", 280) : 0} />{/if}
  {#if !fullscreen && layout.right}<Resizer section="manuscript" side="right" usual={280} other={layout.left ? width("manuscript", "left", 260) : 0} />{/if}
  {#if fullscreen || layout.left}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <aside
      class="tree"
      class:panel-left={!fullscreen}
      class:edge-panel={fullscreen}
      class:shown={edge === "left"}
      style:width={fullscreen ? `${width("manuscript", "left", 260)}px` : null}
      aria-label={t("section.manuscript")}
      inert={fullscreen && edge !== "left"}
      onmouseenter={enterEdge}
      onmouseleave={leaveEdge}
      onfocusout={leaveEdge}
    >
      {#if game}
        <p class="gamebook-summary" title={t("gamebook.summaryHint")}>
          {(["paragraphs", "empty", "orphans", "deadEnds", "pages"] as const).map((k) => (game.summary[k] === 1 ? t(`gamebook.summary.${k}.one`) : t(`gamebook.summary.${k}`, { n: game.summary[k] }))).join(" · ")}
        </p>
      {/if}
      <div class="tree-actions" class:gamebook>
        <div class="tree-group" role="group" aria-labelledby="tree-add">
          <div class="caption-row">
            <span class="caption" id="tree-add">{gamebook ? "" : t("tree.add")}</span>
            <span class="fold">
              <button class="icon-only" title={t("tip.reveal")} aria-label={t("tree.reveal")} onclick={() => void showInTree()}><Icon name="focus" /></button>
              <button class="icon-only" title={t("tip.foldAll")} aria-label={t("tree.foldAll")} onclick={() => markOnly(foldScope, containers(tree))}><Icon name="collapse" /></button>
              <button class="icon-only" title={t("tip.unfoldAll")} aria-label={t("tree.unfoldAll")} onclick={() => markOnly(foldScope, [])}><Icon name="expand" /></button>
            </span>
          </div>
          {#if !gamebook}
          <div class="add">
            <button title={withShortcut(t("tip.newScene"), "newScene")} aria-label={t("tree.newScene")} onclick={newScene}><Icon name="scene" /><span>{t("level.scene")}</span></button>
            <button title={withShortcut(t("tip.newChapter"), "newChapter")} aria-label={t("tree.newChapter")} onclick={() => newContainer("chapter")}><Icon name="chapter" /><span>{t("level.chapter")}</span></button>
            {#if series}
              <button title={t("tip.newBook")} aria-label={t("tree.newBook")} onclick={newBook}><Icon name="novel" /><span>{t("level.book")}</span></button>
            {/if}
            {#if project.settings.structure.parts}
              <button title={t("tip.newPart")} aria-label={t("tree.newPart")} onclick={() => newContainer("part")}><Icon name="part" /><span>{t("level.part")}</span></button>
            {/if}
            <button title={t("tip.importWord")} aria-label={t("import.addDocument")} onclick={chooseWord}><Icon name="word" /><span>{t("import.wordShort")}</span></button>
          </div>
          {:else}
          <div class="add gamebook-add">
            <button title={withShortcut(t("gamebook.newParagraphTip"), "newScene")} aria-label={t("gamebook.new.title")} onclick={openNewParagraph}><Icon name="scene" /><span>{t("gamebook.paragraphShort")}</span></button>
            <button title={t("gamebook.newPageTip")} aria-label={t("gamebook.newPage")} onclick={newPage}><Icon name="scene" /><span>{t("gamebook.page")}</span></button>
            <button title={t("gamebook.shuffle.tip")} aria-label={t("gamebook.shuffle.title")} onclick={() => openShuffle("shuffle")}><Icon name="shuffle" /><span>{t("gamebook.shuffle.button")}</span></button>
            <button title={t("gamebook.reorder.tip")} aria-label={t("gamebook.reorder.title")} onclick={() => openShuffle("reorder")}><Icon name="sortDown" /><span>{t("gamebook.reorder.button")}</span></button>
            <button title={t("gamebook.graph.tip")} aria-label={t("gamebook.graph.title")} onclick={openGraph}><Icon name="graph" /><span>{t("gamebook.graph.button")}</span></button>
          </div>
          {/if}
        </div>
      </div>
      {#if tree.children.length === 0}
        <p class="empty">{t("tree.empty")}</p>
      {/if}
      {#if chosen.length > 1}
        <div class="chosen" role="group">
          <span>{t("tree.chosen", { n: chosen.length })}</span>
          <button class="primary" title={t("tip.merge")} onclick={merge}>{t("tree.merge")}</button>
          <button onclick={() => (chosen = [])}>{t("tree.cancel")}</button>
        </div>
      {/if}
      <ul role="tree" bind:this={treeList} ondragend={() => (dragging = null)}>
        {#each tree.children as node (node.path)}
          <TreeItem
            {node}
            depth={0}
            loose={node.kind === "scene"}
            {selected}
            {chosen}
            headings={headingMap}
            {dragging}
            onSelect={(path, add) => {
              choose(path, !!add);
              selected = path;
              active = path;
              picked = path;
              void bringIntoView(path);
            }}
            onRename={rename}
            onDragStart={(path) => (dragging = path)}
            onDrop={drop}
            onMenu={(path, x, y) => (menu = { path, x, y })}
            onDelete={remove}
            onMoveBy={moveBy}
            {renaming}
            {foldScope}
            {marks}
            {unit}
            game={game?.marks ?? null}
            showLinks={project.settings.gamebook.showLinks}
          />
        {/each}
      </ul>
      {#if undoable}
        <p class="undo" role="status">
          <span>{t(`undo.done.${undoable}`)}</span>
          <button title={t("undo.tip")} onclick={undoChange}>{t("undo.action")}</button>
          <button
            class="close"
            aria-label={t("help.close")}
            onclick={() => {
              project.lastChange = null;
              undoable = null;
            }}>×</button
          >
        </p>
      {/if}
    </aside>
  {/if}

  {#if word}
    <WordImport
      content={word.content}
      fileName={word.fileName}
      bind:roles={wordRoles}
      bind:blanks={wordBlanks}
      bind:marks={wordMarks}
      action={t("import.into")}
      busy={wordBusy}
      error={wordError}
      onDone={importWord}
      onCancel={() => (word = null)}
    >
      {#snippet footer(book: ImportedBook)}
        <div class="word-where">
          {#if topParts.some((c) => c.kind === "book" || !book.hasParts)}
            <label
              >{t("import.where")}
              <select bind:value={wordInto}>
                {#if !series}<option value="">{t("import.where.end")}</option>{/if}
                {#each topParts.filter((c) => c.kind === "book" || !book.hasParts) as part (part.path)}
                  <option value={part.path}>{part.kind === "book" ? t("import.where.book", { book: part.title }) : t("import.where.part", { part: part.title })}</option>
                {/each}
              </select>
            </label>
          {/if}
          {#if lastChapter && book.parts[0]?.chapters[0]?.untitled}
            <label class="check"><input type="checkbox" bind:checked={wordContinues} /> {t("import.continueChapter", { chapter: headingMap.get(lastChapter.path)?.replace(/\n/g, " · ") ?? lastChapter.title })}</label>
          {/if}
          {#if book.hasParts && !project.settings.structure.parts}
            <p class="note">{t("import.partsOn")}</p>
          {/if}
        </div>
      {/snippet}
    </WordImport>
  {/if}

  {#if menu}
    {@const node = findNode(menu.path)}
    {@const many = chosen.length > 1 && chosen.includes(menu.path)}
    <div class="menu-backdrop" role="presentation" onmousedown={() => (menu = null)} oncontextmenu={(e) => { e.preventDefault(); menu = null; }}></div>
    <div class="menu" role="menu" style="left: {menu.x}px; top: {menu.y}px" use:keepInView={menu}>
      {#if chosen.length > 1 && chosen.includes(menu.path)}
        <button role="menuitem" onclick={merge}>{t("tree.mergeChosen", { n: chosen.length })}</button>
        <button
          role="menuitem"
          onclick={() => {
            menu = null;
            bulk = scenesOf(tree).map((n) => n.path).filter((path) => chosen.includes(path));
          }}>{t("bulk.menu", { n: chosen.length })}</button
        >
        <hr />
      {/if}
      <button role="menuitem" title={t("tip.openBeside")} onclick={() => { const path = menu!.path; menu = null; nav?.open(path, true); }}>{t("panes.openBeside")}</button>
      <hr />
      {#if !gamebook}
        <button role="menuitem" onclick={() => menuNewScene(menu!.path)}>{node?.kind === "scene" ? t("tree.newSceneAfter") : t("tree.newSceneInside")}</button>
      {/if}
      <button role="menuitem" onclick={() => menuRename(menu!.path)}>{t("tree.rename")}</button>
      {#if !gamebook}
        <button role="menuitem" onclick={() => moveBy(menu!.path, -1)}>{shortcutless(t("tree.moveUp"))}</button>
        <button role="menuitem" onclick={() => moveBy(menu!.path, 1)}>{shortcutless(t("tree.moveDown"))}</button>
      {:else if node?.kind === "scene" && node.number === undefined}
        <button role="menuitem" onclick={() => placePage(menu!.path, node!.position === "after" ? "before" : "after")}
          >{t(node.position === "after" ? "gamebook.moveBefore" : "gamebook.moveAfter")}</button
        >
      {/if}
      <hr />
      <button role="menuitem" onclick={() => startTransfer(menu!.path, "move")}>{many ? t("transfer.moveChosen", { n: chosen.length }) : t("transfer.moveTo")}</button>
      <button role="menuitem" onclick={() => startTransfer(menu!.path, "copy")}>{many ? t("transfer.copyChosen", { n: chosen.length }) : t("transfer.copyTo")}</button>
      <hr />
      <button role="menuitem" class="danger" onclick={() => remove(menu!.path)}>{t("tree.deleteItem")}</button>
    </div>
  {/if}

  <main class="center">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="bars"
      class:edge-top={fullscreen}
      class:shown={edge === "top"}
      inert={fullscreen && edge !== "top"}
      onmouseenter={enterEdge}
      onmouseleave={leaveEdge}
      onfocusout={leaveEdge}
    >
    <ManuscriptToolbar
      bind:level
      bind:focusMode
      bind:typewriter
      bind:lens
      bind:moreOpen
      parts={project.settings.structure.parts}
      books={series}
      {fullscreen}
      {raw}
      onToggleFullscreen={toggleFullscreen}
      onToggleRaw={toggleRaw}
      onReadAloud={active && editors.get(active) ? () => active && editors.get(active)?.readAloud() : undefined}
    />
    <!-- In full screen the formatting comes out with the toolbar, as the bar at the top. -->
    {#if app.settings.formatBar || fullscreen || (viewport.keyboard && viewport.width === "narrow")}
      <FormatBar
        disabled={!active}
        onFormat={(action) => active && editors.get(active)?.format(action)}
        onSplit={(kind) => active && editors.get(active)?.split(kind)}
        noSplit={gamebook}
        boxes={gamebook ? project.settings.gamebook.boxes : []}
        {boxValues}
        onBox={gamebook ? insertBox : undefined}
        onParagraph={gamebook ? () => active && editors.get(active)?.newParagraph() : undefined}
      />
    {/if}
    </div>
    {#if error}
      <p class="error" role="alert"><ErrorText text={error} /></p>
    {/if}
    <div class="page" class:typewriter bind:this={page}>
      <div class="column" style="max-width: {appearance().lineWidth}ch">
        {#if items.length === 0}
          <p class="empty">{t("editor.empty")}</p>
        {/if}
        {#each items as item (item.type === "scene" ? `${item.node.path}|${raw}` : `h|${item.path}`)}
          {#if item.type === "heading"}
            <h2 class="heading {item.kind}" class:opening={!!(item.number && item.title) && renamingHeading !== item.path}>
              {#if renamingHeading === item.path}
                <input
                  bind:value={headingDraft}
                  use:focusOnMount
                  aria-label={t("tree.rename")}
                  onblur={() => commitHeading(item.path)}
                  onkeydown={(e) => {
                    if (e.key === "Enter") commitHeading(item.path);
                    if (e.key === "Escape") renamingHeading = null;
                  }}
                />
              {:else}
                {#if item.number && item.title}
                  <span class="number">{item.number}</span>
                  <button class="title" title={t("tree.renameHint")} onclick={() => startHeading(item.path)}>{item.title}</button>
                {:else}
                  <button title={t("tree.renameHint")} onclick={() => startHeading(item.path)}>{item.text}</button>
                {/if}
              {/if}
            </h2>
          {:else}
            <SceneBlock
              {project}
              node={item.node}
              {raw}
              {typewriter}
              {focusMode}
              {lens}
              {diskRev}
              {register}
              onSplitScene={splitScene}
              onSplitChapter={splitChapter}
              onLeave={leave}
              current={manyScenes && active === item.node.path}
              onFocus={(path) => {
                // The tree follows the cursor: the scene being written is the one selected.
                panes.writing = path;
                active = path;
                selected = path;
                picked = null;
              }}
              onText={(path, text) => {
                texts[path] = raw ? splitNote(text).body : text;
                edited();
              }}
              onAddAfter={addAfter}
              onRename={rename}
              onSelection={(path, text) => (selection = { path, text })}
            />
          {/if}
        {/each}
      </div>
    </div>
    {#if app.settings.statusBar && !fullscreen}
      <StatusBar {unit} gamebook={statusGamebook} scene={statusScene} selected={selectedWords} view={statusView} daily={project.settings.goals.daily} days={project.settings.goals.days} />
    {/if}
  </main>

  <!-- In full screen the panes beside the text wait until it is left. -->
  {#if beside && !fullscreen}{@render beside()}{/if}

  {#if fullscreen}
    <!-- Without a mouse or Esc nothing else leaves full screen: a small × does, on every device. -->
    <button type="button" class="leave-fullscreen" title={t("mode.leaveFullscreen")} aria-label={t("mode.leaveFullscreen")} onclick={toggleFullscreen}>×</button>
  {/if}

  {#if fullscreen}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="edge-panel right"
      class:shown={edge === "right"}
      style:width="{width('manuscript', 'right', 280)}px"
      inert={edge !== "right"}
      onmouseenter={enterEdge}
      onmouseleave={leaveEdge}
      onfocusout={leaveEdge}
    >
      {@render side()}
    </div>
  {:else if layout.right}
    {@render side()}
  {/if}
</div>

{#snippet side()}
    <SidePanel {project} path={inspected} version={rev * 100000 + localRev * 1000 + edits} {diskRev} commentPaths={shownScenes}>
      {#snippet properties()}
    <PropertiesPanel
      showToday={fullscreen}
      {project}
      path={inspected}
      {rev}
      {localRev}
      sceneTexts={shownScenes.map((p) => texts[p] ?? "")}
      activeText={inspected ? (texts[inspected] ?? null) : null}
      onChanged={async () => {
        localRev++;
        await onReload();
      }}
      beforeRead={async (path) => {
        await editors.get(path)?.flush();
      }}
      onRestored={onDiskChange}
      onRename={rename}
    />
      {/snippet}
    </SidePanel>
{/snippet}

{#if newPageIn !== null}
  <Dialog label={t("gamebook.newPage")} onClose={() => (newPageIn = null)} width={420}>
    <form
      class="page-form"
      onsubmit={(e) => {
        e.preventDefault();
        createPage();
      }}
    >
      <h2>{t("gamebook.newPage")}</h2>
      <!-- svelte-ignore a11y_autofocus -->
      <label>{t("gamebook.pageTitle")} <input bind:value={newPageTitle} placeholder={t("gamebook.newPageTitle")} autofocus /></label>
      <p class="muted">{t("gamebook.pageTitleHint")}</p>
      <div class="page-actions">
        <button type="button" onclick={() => (newPageIn = null)}>{t("tree.cancel")}</button>
        <button type="submit" class="primary">{t("gamebook.new.create")}</button>
      </div>
    </form>
  </Dialog>
{/if}

{#if newParagraphIn !== null}
  {@const scope = newParagraphIn}
  {@const book = noteIndex ? gamebookOf(noteIndex, project.settings) : null}
  <NewParagraphDialog
    title=""
    hidden={false}
    noReference
    paragraphs={(book?.inScope(scope) ?? []).map((x) => ({ title: x.title, number: x.number, empty: x.empty }))}
    firstFree={book?.firstFreeNumber(scope) ?? 1}
    onCreate={async (title, spec) => {
      const made = await project.createParagraph(scope, title, spec);
      await run(async () => made.path, "start");
    }}
    onClose={() => (newParagraphIn = null)}
  />
{/if}
{#if transferring}
  <TransferDialog {project} paths={transferring.paths} mode={transferring.mode} onDone={transferred} onClose={() => (transferring = null)} />
{/if}
{#if bulk}
  <BulkPropertyDialog {project} paths={bulk} onDone={() => run(async () => {})} onClose={() => (bulk = null)} />
{/if}
{#if shuffling !== null && noteIndex}
  <ShuffleDialog
    mode={shuffleMode}
    {project}
    notes={noteIndex}
    scope={shuffling}
    run={(operation) =>
      run(async () => {
        await operation();
        await documents(project).refreshAll();
      })}
    onOpen={(path) => {
      shuffling = null;
      nav?.open(path);
    }}
    onClose={() => (shuffling = null)}
  />
{/if}

<style>
  .manuscript {
    position: relative;
    display: grid;
    height: 100%;
  }
  .tree {
    border-right: 1px solid var(--border);
    background: var(--bg-panel);
    overflow: auto;
    padding: 8px;
  }
  .undo {
    position: sticky;
    bottom: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 8px 0 0;
    padding: 6px 8px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg);
    font-size: 12px;
    color: var(--text-muted);
  }
  .undo span {
    flex: 1;
    min-width: 0;
  }
  .undo button {
    padding: 2px 8px;
    font-size: 12px;
  }
  .undo button.close {
    border: none;
    background: none;
    padding: 2px 4px;
  }
  .gamebook-summary {
    margin: 4px 10px 2px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .tree-actions {
    display: grid;
    gap: 10px;
    margin-bottom: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--border);
  }
  .tree-group {
    display: grid;
    gap: 4px;
  }
  .caption {
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
  }
  /* One row however many buttons there are: a fourth one wrapping alone looked broken. */
  .tree-actions .add {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 3px;
  }
  .tree-actions .add.gamebook-add {
    grid-auto-flow: row;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .tree-actions .add button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 0;
    padding: 6px 2px;
    font-size: 11px;
  }
  .tree-actions .add button span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .caption-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .tree-actions .fold {
    display: flex;
    gap: 2px;
  }
  .tree-actions .fold button {
    padding: 1px 4px;
    border-color: transparent;
    background: none;
    color: var(--text-muted);
  }
  .tree-actions .fold button:hover {
    color: var(--text);
    background: var(--bg-hover);
  }
  .icon-only {
    display: inline-flex;
    align-items: center;
    padding: 3px 5px;
  }
  .tree ul {
    margin: 0;
    padding: 0;
  }
  .center {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--editor-bg);
  }
  .chosen {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin: 0 8px 6px;
    padding: 6px 8px;
    border-radius: 6px;
    background: var(--bg-hover);
    font-size: 12px;
  }
  .chosen span {
    flex: 1;
  }
  .word-where {
    display: grid;
    gap: 6px;
    font-size: 13px;
  }
  .word-where label {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--text-muted);
  }
  .word-where .note {
    margin: 0;
    color: var(--text-muted);
  }
  .menu-backdrop {
    position: fixed;
    inset: 0;
    z-index: 20;
  }
  .menu {
    position: fixed;
    z-index: 21;
    display: grid;
    min-width: 200px;
    padding: 4px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  }
  .menu button {
    padding: 6px 10px;
    border: none;
    background: none;
    text-align: left;
  }
  .menu button:hover {
    background: var(--bg-hover);
  }
  .menu hr {
    width: 100%;
    margin: 4px 0;
    border: none;
    border-top: 1px solid var(--border);
  }
  .menu .danger {
    color: var(--danger);
  }
  /* Full screen: the bars and the panels wait off screen, at the edge they come out from. */
  .bars.edge-top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 16;
    background: var(--editor-bg);
    transform: translateY(-100%);
    transition: transform 0.15s ease-out;
  }
  .edge-panel {
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: 16;
    transition: transform 0.15s ease-out;
  }
  aside.edge-panel {
    left: 0;
    transform: translateX(-100%);
  }
  .edge-panel.right {
    right: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg-panel);
    transform: translateX(100%);
  }
  .edge-panel.right > :global(*) {
    flex: 1;
  }
  .bars.edge-top.shown,
  .edge-panel.shown {
    transform: none;
    box-shadow: 0 0 16px rgba(0, 0, 0, 0.16);
  }
  .page {
    flex: 1;
    overflow: auto;
    padding: 16px 32px 30vh;
  }
  .page.typewriter {
    padding-bottom: 50vh;
  }
  .column {
    margin: 0 auto;
    /* Follows the text size, so zooming scales headings and line length too. */
    font-family: var(--editor-font);
    font-size: var(--editor-size);
  }
  .heading {
    font-family: var(--editor-font);
    font-weight: 400;
    text-align: center;
    margin: 48px 0 8px;
    font-size: 1.3em;
  }
  .heading {
    white-space: pre-line;
  }
  .heading button {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    cursor: text;
  }
  .heading input {
    font: inherit;
    text-align: center;
    width: 100%;
  }
  .heading.part {
    font-size: 1.7em;
    margin-top: 72px;
  }
  /* An opening as in a printed book: the number small and spaced, the title below it. */
  .heading .number {
    display: block;
    font-family: var(--ui-font, inherit);
    font-size: 0.55em;
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: var(--accent);
    margin-bottom: 10px;
  }
  .heading .title {
    display: block;
    margin: 0 auto;
    font-size: 1.5em;
    line-height: 1.2;
  }
  .heading.opening {
    margin-bottom: 32px;
  }
  .empty {
    color: var(--text-muted);
    padding: 8px;
  }
  .error {
    color: var(--danger);
    padding: 0 12px;
  }
  .page-form {
    display: grid;
    gap: 10px;
  }
  .page-form h2 {
    margin: 0;
    font-size: 17px;
  }
  .page-form label {
    display: grid;
    gap: 4px;
    font-size: 13px;
  }
  .page-form .muted {
    margin: 0;
    font-size: 13px;
    color: var(--text-muted);
  }
  .page-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .leave-fullscreen {
    position: fixed;
    top: calc(env(safe-area-inset-top, 0px) + 10px);
    right: calc(env(safe-area-inset-right, 0px) + 10px);
    z-index: 40;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    min-height: 0;
    padding: 0;
    font-size: 18px;
    line-height: 1;
    color: var(--muted);
    background: transparent;
    border: 1px solid var(--border);
    border-radius: 50%;
    opacity: 0.5;
  }
  .leave-fullscreen:hover,
  .leave-fullscreen:focus-visible {
    opacity: 1;
  }
</style>
