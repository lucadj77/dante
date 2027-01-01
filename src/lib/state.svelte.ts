import { setShortcuts } from "./editor/shortcuts";
import { LANGUAGES, translate, type MessageKey } from "./i18n";
import { formatNumber } from "./core/numbers";

export interface AppSettings {
  language: string;
  /** Light or dark as the system is, or one of the themes. */
  theme: "system" | "light" | "sepia" | "dark" | "night";
  /** The colour of buttons, links and selections: one of ACCENTS, or "" for the theme's own. */
  accent: string;
  /** The size of the whole interface, as a share of the usual one (1); the editor's text follows it too. */
  uiZoom: number;
  /** The look of the window: flat panels ("plain") or the page and the panels as cards ("cards"). */
  style: "plain" | "cards";
  /** Only what writing needs is in sight; the rest stays in the commands of the search. */
  essential: boolean;
  fontFamily: string;
  fontSize: number;
  /** Maximum line length in the editor, in characters. */
  lineWidth: number;
  /** Space between the lines of a paragraph, as a multiple of the font size. */
  lineHeight: number;
  /** Height of the empty line between paragraphs, as a share of a line: 1 is a whole line. */
  paragraphGap: number;
  /** Enter starts a new paragraph, and the empty lines between paragraphs are not shown. */
  paragraphs: boolean;
  /** Indent of the first line of each paragraph, in em; 0 for none. */
  indent: number;
  /** Paragraphs justified, as in a book, instead of ragged on the right. */
  justify: boolean;
  /** The system's spelling checker in the editor. */
  spellcheck: boolean;
  userName: string;
  /** The name was asked for at the first project opened: it is not asked again. */
  nameAsked: boolean;
  /** The formatting bar under the manuscript toolbar. */
  formatBar: boolean;
  /** Revision mode: changes are written as CriticMarkup signed with the user name. */
  revisions: boolean;
  /** Length analysis in the statistics: what to measure ("" for the project's unit) and at which level. */
  statsUnit: "words" | "characters" | "";
  statsLevel: "scene" | "chapter" | "part" | "book";
  /** A light shade on the row the cursor is on. */
  lineHighlight: boolean;
  /** The length of each scene, chapter and part beside its name in the tree. */
  treeCounts: boolean;
  /** Asks, when an empty line more than usual is left, whether to write a blank line that shows. */
  askBlankLines: boolean;
  /** Names of the Story Bible dotted underlined in the text, with their menu on a right click. */
  namedNotes: boolean;
  /** Look for a newer version at every start. */
  checkUpdates: boolean;
  /** Where updates come from: "stable", "beta", or "" for Stable (Beta if a beta is installed). */
  updateChannel: "stable" | "beta" | "";
  /** A version the update bar was told to skip: the checks made by themselves pass over it. */
  skippedVersion: string;
  /** Where backups go, a folder of this computer; empty for Documents/Dante backup. */
  backupFolder: string;
  /** A backup when a project closes (or Dante quits), if something changed since the last. */
  backupOnClose: boolean;
  /** How many backups of each project are kept. */
  backupKeep: number;
  /** A backup every so many minutes while a project is open, if something changed; 0 for never. */
  backupEvery: number;
  /** The bar under the text with the words of the scene and of today. */
  statusBar: boolean;
  /** The last writing session chosen: its minutes and the words to reach (0 for none). */
  sprintMinutes: number;
  sprintWords: number;
  /** The same, for projects that count characters. */
  sprintCharacters: number;
  /** The writing shortcuts the user changed: the command and its combination, as in editor/shortcuts. */
  shortcuts: Record<string, string>;
  /** When this device syncs a project linked to Google Drive by itself. */
  syncOnOpen: boolean;
  syncAfterSave: boolean;
  syncOnClose: boolean;
  /** Every so many minutes too; 0 for never. */
  syncEvery: number;
  /** A backup of the project on Drive at the first sync of the day or of the week. */
  driveBackups: "day" | "week" | "off";
  /** How many backups of each project are kept on Drive. */
  driveBackupKeep: number;
}

const STORAGE_KEY = "dante.app-settings";

function defaults(): AppSettings {
  const browser = typeof navigator !== "undefined" ? navigator.language.slice(0, 2) : "en";
  return {
    language: browser === "it" ? "it" : "en",
    theme: "system",
    accent: "",
    uiZoom: 1,
    style: "plain",
    essential: false,
    fontFamily: "Georgia, 'Iowan Old Style', 'Palatino Linotype', serif",
    fontSize: 18,
    lineWidth: 68,
    lineHeight: 1.7,
    paragraphGap: 1,
    paragraphs: true,
    indent: 0,
    justify: false,
    spellcheck: true,
    userName: "",
    nameAsked: false,
    formatBar: true,
    revisions: false,
    statsUnit: "",
    statsLevel: "chapter",
    lineHighlight: false,
    treeCounts: true,
    namedNotes: true,
    askBlankLines: true,
    checkUpdates: true,
    updateChannel: "",
    skippedVersion: "",
    backupFolder: "",
    backupOnClose: true,
    backupKeep: 10,
    backupEvery: 0,
    statusBar: true,
    sprintMinutes: 25,
    sprintWords: 0,
    sprintCharacters: 0,
    shortcuts: {},
    syncOnOpen: true,
    syncAfterSave: true,
    syncOnClose: true,
    syncEvery: 0,
    driveBackups: "day",
    driveBackupKeep: 5,
  };
}

// Application settings belong to this computer, not to the project, so they are kept
// in the app's own storage rather than in the project folder.
function load(): AppSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return { ...defaults(), ...JSON.parse(stored) };
  } catch {
    // Storage unavailable: defaults are fine.
  }
  return defaults();
}

export const app = $state<{ settings: AppSettings }>({ settings: load() });
setShortcuts(app.settings.shortcuts);

export function saveAppSettings(settings: AppSettings) {
  app.settings = settings;
  setShortcuts(settings.shortcuts);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Not persisted; the settings still apply to this session.
  }
}

/** What a novel can have of its own on this computer: theme, accent, font and the page of the editor. */
export const LOOK_KEYS = ["theme", "accent", "fontFamily", "fontSize", "lineWidth", "lineHeight", "paragraphGap", "indent", "justify"] as const;
export type Look = Pick<AppSettings, (typeof LOOK_KEYS)[number]>;

const LOOKS_KEY = "dante.project-looks";

function loadLooks(): Record<string, Partial<Look>> {
  try {
    const stored = JSON.parse(localStorage.getItem(LOOKS_KEY) ?? "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
}

/**
 * The look of the open novel, when it has one of its own. It is kept on this computer under
 * the project's id, not in the project: co-authors keep theirs, and a font missing elsewhere
 * does no harm.
 */
export const look = $state<{ id: string; own: Partial<Look> | null }>({ id: "", own: null });

/** The look of the computer, as a novel's own look starts. */
export function lookOf(settings: AppSettings): Look {
  return Object.fromEntries(LOOK_KEYS.map((k) => [k, settings[k]])) as unknown as Look;
}

/** Follows the look kept for the project with this id; "" for a project that has none, or none open. */
export function openLook(id: string) {
  look.id = id;
  look.own = id ? (loadLooks()[id] ?? null) : null;
}

/** Gives the open novel a look of its own (`own`), or takes it back to the computer's (null). */
export function saveLook(id: string, own: Partial<Look> | null) {
  look.id = id;
  look.own = own;
  try {
    const looks = loadLooks();
    if (own) looks[id] = own;
    else delete looks[id];
    localStorage.setItem(LOOKS_KEY, JSON.stringify(looks));
  } catch {
    // Not persisted; the look still applies to this session.
  }
}

/** The settings as they apply now: the computer's, with the open novel's own look over them. */
export function appearance(): AppSettings {
  return look.own ? { ...app.settings, ...look.own } : app.settings;
}

const FONT_MIN = 12;
const FONT_MAX = 32;

/** Makes the text larger or smaller by `step` points, or back to the default with 0. */
export function zoom(step: number) {
  const now = appearance().fontSize;
  const size = step === 0 ? defaults().fontSize : Math.min(FONT_MAX, Math.max(FONT_MIN, now + step));
  if (size === now) return;
  // A novel with a look of its own keeps its size apart from the computer's.
  if (look.own) saveLook(look.id, { ...look.own, fontSize: size });
  else saveAppSettings({ ...app.settings, fontSize: size });
}

/** A number in the interface language, thousands always grouped. */
export function num(n: number, digits = 0): string {
  return formatNumber(n, app.settings.language, digits);
}

export function t(key: MessageKey, values?: Record<string, string | number>): string {
  return translate(app.settings.language, key, values);
}

/** A text that speaks of words, or its version for characters (key + "Chars") when the project counts those. */
export function tu(key: MessageKey, unit: "words" | "characters", values?: Record<string, string | number>): string {
  const chars = `${key}Chars`;
  return t(unit === "characters" && chars in LANGUAGES.en.messages ? (chars as MessageKey) : key, values);
}

const EXPORT_KEY = "dante.last-export-settings";
type ExportPreferences = Parameters<typeof import("./core/project").Project.create>[3];

/** The headings and export choices used last, as the starting point of new projects. */
export function rememberExportPreferences(preferences: NonNullable<ExportPreferences>) {
  try {
    localStorage.setItem(EXPORT_KEY, JSON.stringify(preferences));
  } catch {
    // Not remembered: new projects start from the defaults.
  }
}

export function exportPreferences(): ExportPreferences {
  try {
    const stored = localStorage.getItem(EXPORT_KEY);
    return stored ? JSON.parse(stored) : undefined;
  } catch {
    return undefined;
  }
}

export interface RecentProject {
  path: string;
  title: string;
  /** ISO date of the last opening. */
  opened: string;
  /** In a browser, the folder's name: the browser does not tell where it is. */
  folder?: string;
}

const RECENT_KEY = "dante.recent-projects";
const RECENT_MAX = 10;

function loadRecent(): RecentProject[] {
  try {
    const stored = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((r) => typeof r?.path === "string") : [];
  } catch {
    return [];
  }
}

/** Projects opened on this computer, most recent first. Kept with the app settings. */
export const recent = $state<{ projects: RecentProject[] }>({ projects: loadRecent() });

function saveRecent(projects: RecentProject[]) {
  recent.projects = projects;
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(projects));
  } catch {
    // Not persisted; the list still applies to this session.
  }
}

export function rememberProject(path: string, title: string, folder?: string) {
  const others = recent.projects.filter((r) => r.path !== path);
  saveRecent([{ path, title, opened: new Date().toISOString(), ...(folder ? { folder } : {}) }, ...others].slice(0, RECENT_MAX));
}

export function forgetProject(path: string) {
  saveRecent(recent.projects.filter((r) => r.path !== path));
}
