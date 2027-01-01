import { parseDocument } from "yaml";
import { COVER_PALETTES, COVER_TEMPLATES, hexColor, type CoverSettings } from "./cover";
import { authorsOf } from "./export/files";
import { parsePropertyDefs, serializePropertyDefs, type PropertyDef } from "./properties";
import { emptyCalendar, parseCalendar, serializeCalendar, type CalendarSettings } from "./calendar";
import { defaultBoxTypes, type BoxType } from "./gamebook/boxes";

export const SETTINGS_FILE = "dante.yaml";

export type NumberStyle = "arabic" | "roman" | "words" | "ordinal" | "none";

/** How the headings of a level (parts, chapters, scenes) are written. */
export interface LevelSettings {
  numbering: NumberStyle;
  /** Shows the label before the number, as in "Chapter 3". */
  showLabel: boolean;
  /** Word shown before the number, such as "Chapter". */
  label: string;
  showTitle: boolean;
  /** Text between number and title, such as ": " or ". "; "\n" puts the title on its own line. */
  separator: string;
}

/** How a new part, chapter or scene is set apart from what comes before it. */
export type Separator = "pageBreak" | "blankLine" | "twoBlankLines" | "characters" | "none";

/** The sign that, in the scene separator's text, starts a new line, as written by default. */
export const LINE_SIGN = "\\n";

/**
 * The scene separator as the export lays it out: each sign starts a new line, and the empty
 * lines at either end are blank lines around the characters, so "\n* * *\n" is three
 * asterisks between two blank lines.
 */
export function separatorParts(text: string, sign = LINE_SIGN): { before: number; lines: string[]; after: number } {
  const all = (sign ? text.split(sign) : [text]).flatMap((line) => line.split("\n"));
  let start = 0;
  while (start < all.length && !all[start].trim()) start++;
  if (start === all.length) return { before: Math.max(1, all.length - 1), lines: [], after: 0 };
  let end = all.length;
  while (!all[end - 1].trim()) end--;
  return { before: start, lines: all.slice(start, end).map((l) => l.trim()), after: all.length - end };
}

/**
 * How dialogue is marked, by the conventions of different countries:
 * - guillemets «Vieni» (Italy, Switzerland, Russia), guillemetsSpaced « Viens » (France),
 *   guillemetsReversed »Komm« (German books, Denmark);
 * - curly “Come” (United States), curlySingle ‘Come’ (United Kingdom), low „Komm“
 *   (Germany, Austria, Czechia), lowPolish „Chodź” (Poland, Hungary, Romania),
 *   swedish ”Kom” (Sweden, Finland);
 * - dash: — Vieni — disse (Italy), dashAttached: —Ven —dijo él— (Spain, Latin America,
 *   Portugal, Brazil).
 * Straight quotes become the chosen marks; with a dash, guillemets and straight quotes
 * become dashes, while curly quotes stay as quotation marks inside dialogue. Dialogue typed
 * with dashes takes the chosen marks too. New projects keep dialogue as typed.
 */
export const QUOTE_STYLES = [
  "keep",
  "guillemets",
  "guillemetsSpaced",
  "guillemetsReversed",
  "curly",
  "curlySingle",
  "low",
  "lowPolish",
  "swedish",
  "dash",
  "dashAttached",
] as const;
export type QuoteStyle = (typeof QUOTE_STYLES)[number];

/** The usual way of marking dialogue in a language's books. */
export function defaultQuotes(language: string): QuoteStyle {
  const byLanguage: Record<string, QuoteStyle> = {
    it: "guillemets",
    fr: "guillemetsSpaced",
    es: "dashAttached",
    pt: "dashAttached",
    de: "low",
    cs: "low",
    sk: "low",
    pl: "lowPolish",
    hu: "lowPolish",
    ro: "lowPolish",
    sv: "swedish",
    fi: "swedish",
    da: "guillemetsReversed",
    ru: "guillemets",
    uk: "guillemets",
  };
  if (language.toLowerCase() === "en-gb") return "curlySingle";
  return byLanguage[language.slice(0, 2).toLowerCase()] ?? "curly";
}

export interface TypographySettings {
  quotes: QuoteStyle;
  /** Dash used for dialogue with a dash style: em dash (—) or en dash (–). */
  dialogueDash: "em" | "en";
  /** l'amico becomes l’amico. */
  apostrophes: boolean;
  /** ... becomes …, and E' becomes È. */
  ellipsis: boolean;
  /** Removes double spaces and spaces before punctuation. */
  spaces: boolean;
  /** Quotes, apostrophes, ellipses and dialogue dashes are also corrected while typing. */
  whileTyping: boolean;
}

/** Texts around the novel. Empty ones are left out. */
export interface ParatextSettings {
  dedication: string;
  epigraph: string;
  epigraphSource: string;
  authorNote: string;
  acknowledgements: string;
  colophon: string;
}

/** Page sizes offered on export, width and height in centimetres. */
export const PAGE_SIZES = {
  a4: [21, 29.7],
  letter: [21.59, 27.94],
  a5: [14.8, 21],
  "15x21": [15, 21],
  "14x21": [14, 21],
  "13x20": [13, 20],
  "12x19": [12, 19],
  "17x24": [17, 24],
  // Paperback trim sizes common with English-language printers, in inches.
  "6x9in": [15.24, 22.86],
  "5.5x8.5in": [13.97, 21.59],
  "5x8in": [12.7, 20.32],
  bformat: [12.9, 19.8],
} as const satisfies Record<string, readonly [number, number]>;

export type PageSize = keyof typeof PAGE_SIZES | "custom";

export type PageUnit = "characters" | "words";

export type ExportFormat = "docx" | "pdf" | "epub" | "md";
export const EXPORT_FORMATS: ExportFormat[] = ["docx", "pdf", "epub", "md"];

export type HeadingKind = "part" | "chapter" | "scene";
export const HEADING_KINDS: HeadingKind[] = ["part", "chapter", "scene"];

/** How the headings of a level look in the exported book. */
export interface HeadingStyle {
  /** Empty: the font of the text. */
  font: string;
  /** Points. */
  size: number;
  align: "left" | "center" | "right";
  bold: boolean;
  italic: boolean;
  /** All capitals, whatever the title is written like. */
  uppercase: boolean;
  /** Space above and below the heading, in points. */
  before: number;
  after: number;
  /** Between the lines of a heading on several lines, as the line spacing of the text. */
  lineSpacing: number;
  /** How far down the page the heading sits when it opens a new page, in centimetres. */
  top: number;
}

/**
 * The headings a layout starts with: plain and as large as the text in a manuscript,
 * larger in a typeset book. Space is counted in lines of the text, as word processors do.
 */
export function defaultHeadings(docx: { profile: "manuscript" | "typeset"; fontSize: number; lineSpacing: number }, parts: boolean): Record<HeadingKind, HeadingStyle> {
  const typeset = docx.profile === "typeset";
  const half = (n: number) => Math.round(n * 2) / 2;
  const line = Math.round(12 * docx.lineSpacing);
  const base = { font: "", align: "center" as const, uppercase: false, lineSpacing: docx.lineSpacing };
  return {
    part: { ...base, size: typeset ? half(docx.fontSize * 1.5) : docx.fontSize, bold: true, italic: false, before: 0, after: line, top: typeset ? 6.3 : 7.6 },
    chapter: { ...base, size: typeset ? half(docx.fontSize * (parts ? 1.3 : 1.5)) : docx.fontSize, bold: typeset || !parts, italic: false, before: 0, after: line, top: typeset ? 4.2 : 5 },
    scene: { ...base, size: docx.fontSize, bold: false, italic: typeset, before: line, after: Math.round(line / 2), top: 0 },
  };
}

/** Line spacing is free between these limits; outside them a page is unreadable. */
export const LINE_SPACING = { min: 0.8, max: 3 };

const within = (value: unknown, min: number, max: number, usual: number): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : usual;
};

/** Completes the headings read from a file with the usual ones of the layout, and keeps the numbers in range. */
function parseHeadings(docx: DocxSettings, raw: unknown, parts: boolean): Record<HeadingKind, HeadingStyle> {
  const usual = defaultHeadings(docx, parts);
  const out = merge(usual, raw);
  for (const kind of HEADING_KINDS) {
    const h = out[kind];
    if (!["left", "center", "right"].includes(h.align)) h.align = usual[kind].align;
    h.size = within(h.size, 6, 96, usual[kind].size);
    h.before = within(h.before, 0, 300, usual[kind].before);
    h.after = within(h.after, 0, 300, usual[kind].after);
    h.lineSpacing = within(h.lineSpacing, LINE_SPACING.min, LINE_SPACING.max, usual[kind].lineSpacing);
    h.top = within(h.top, 0, 20, usual[kind].top);
  }
  return out;
}

/** The white around the text, in centimetres. */
export interface PageMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Width and height of the page of an export, in centimetres. */
export function pageDimensions(docx: Pick<DocxSettings, "pageSize" | "pageWidth" | "pageHeight">): [number, number] {
  if (docx.pageSize === "custom") return [Number(docx.pageWidth) || 21, Number(docx.pageHeight) || 29.7];
  const [width, height] = PAGE_SIZES[docx.pageSize] ?? PAGE_SIZES.a4;
  return [width, height];
}

/** The margins a page starts with: an inch on office paper, two centimetres on a page the size of a book. */
export function defaultMargins(docx: Pick<DocxSettings, "pageSize" | "pageWidth" | "pageHeight">): PageMargins {
  const [width, height] = pageDimensions(docx);
  const margin = Math.min(width, height) < 18 ? 2 : 2.54;
  return { top: margin, bottom: margin, left: margin, right: margin };
}

/** Completes the margins read from a file and keeps them between half a centimetre and a third of the page. */
function parseMargins(docx: DocxSettings, raw: unknown): PageMargins {
  const usual = defaultMargins(docx);
  const out = merge(usual, raw);
  const [width, height] = pageDimensions(docx);
  for (const side of ["top", "bottom", "left", "right"] as const) {
    out[side] = within(out[side], 0.5, (side === "top" || side === "bottom" ? height : width) / 3, usual[side]);
  }
  return out;
}

export interface DocxSettings {
  /** Standard manuscript for agents and publishers, or a typeset, readable book. */
  profile: "manuscript" | "typeset";
  /** Chosen apart from the profile; "custom" uses pageWidth and pageHeight. */
  pageSize: PageSize;
  /** Centimetres, for a custom page size. */
  pageWidth: number;
  pageHeight: number;
  font: string;
  /** Points. */
  fontSize: number;
  /** 1 is single, 2 double; any value between LINE_SPACING.min and LINE_SPACING.max. */
  lineSpacing: number;
  /** First-line indent of paragraphs, in centimetres. */
  indent: number;
  /** Characters between scenes, such as "* * *" or "#", when sceneBreak is "characters". */
  sceneSeparator: string;
  /** What starts a new line in sceneSeparator; "\\n" unless the writer picked another sign. */
  lineSign: string;
  titlePage: boolean;
  /** A table of contents of parts and chapters after the front matter, in Word and PDF. */
  toc: boolean;
  /** Page header: author, title and page number, or the title in a typeset book. */
  header: boolean;
  /** Printed on both sides: `left` is the inner margin and `right` the outer one, on both pages. */
  facing: boolean;
  /** With facing pages, parts and chapters that open a page always open a right-hand one. */
  rightPage: boolean;
  partBreak: Separator;
  chapterBreak: Separator;
  sceneBreak: Separator;
  /** Number above the title on two lines, or the whole heading on one line. */
  /** Headings of scenes in the exported book; none by default. */
  scene: LevelSettings;
  /** Scene numbers start again in each chapter. */
  sceneNumbersRestart: boolean;
  /** No scene heading in a chapter with a single scene. */
  omitSingleSceneHeading: boolean;
  /** Font, size, alignment and space of the headings of parts, chapters and scenes. */
  headings: Record<HeadingKind, HeadingStyle>;
  /** The margins of the page, in Word and PDF. */
  margins: PageMargins;
}

/** A set of export choices kept under a name, such as "For the publisher". */
export interface ExportProfile {
  format: ExportFormat;
  cover: boolean;
  docx: DocxSettings;
}

/** A kind of note, such as a character or a place, defined in dante.yaml. */
export interface NoteType {
  /** Name shown in the app, such as "Character". */
  name: string;
  /** Subfolder of the Codex where new notes of this type go; notes there have this type. */
  folder: string;
  /** A character or emoji shown next to the notes. */
  icon: string;
  /** Properties a new note of this type starts with. */
  properties: string[];
}

export interface GamebookSettings {
  enabled: boolean;
  /** Number of the paragraph the reader starts from. */
  start: number;
  /** A paragraph shorter than this, in the unit of the pages, is marked as short. */
  short: number;
  /** Each paragraph starts on a new page, for the estimate of pages. */
  onePerPage: boolean;
  /** Shows under each paragraph in the tree where it comes from and where it leads. */
  showLinks: boolean;
  boxes: BoxType[];
  /** How the export lays out the paragraphs. */
  export: GamebookExportSettings;
}

/** The export of a gamebook: in place of parts, chapters and scenes, the paragraphs. */
export interface GamebookExportSettings {
  /** The heading of each paragraph: its number, or number and title for a working copy. */
  heading: "number" | "numberTitle";
  /** Written before the number, such as "§ "; empty for the number alone. */
  prefix: string;
  align: "center" | "left";
  /** Size of the number, in points. */
  size: number;
  /** Between two paragraphs: a new page, an empty line, or the characters of `symbol`. */
  separator: "pageBreak" | "blankLine" | "characters";
  symbol: string;
  /** References lead to their paragraph with a click, in Word, PDF and EPUB. */
  links: boolean;
  /** References in bold, as they are written; off, in the weight of the text. */
  bold: boolean;
  /** Boxes in their type's colour, in grey, or as plain text. */
  boxes: "color" | "gray" | "none";
  /** The text of the paragraphs justified, or ragged on the right. */
  justify: boolean;
  /** First-line indent of the text, in centimetres. */
  indent: number;
  /** Space after each paragraph of text, in points. */
  spacing: number;
  /** Size of the text in boxes, in points; 0 for the size of the text. */
  boxSize: number;
  /** The number in bold, and in a font of its own ("" for the font of the text). */
  numberBold: boolean;
  numberItalic: boolean;
  numberFont: string;
}

export function defaultGamebookExport(): GamebookExportSettings {
  return { heading: "number", prefix: "", align: "center", size: 18, separator: "pageBreak", symbol: "✦", links: true, bold: true, boxes: "color", justify: true, indent: 0.5, spacing: 0, boxSize: 0, numberBold: true, numberItalic: false, numberFont: "" };
}

export function defaultGamebook(language = "it"): GamebookSettings {
  return { enabled: false, start: 1, short: 400, onePerPage: true, showLinks: false, boxes: defaultBoxTypes(language), export: defaultGamebookExport() };
}

export interface NovelSettings {
  title: string;
  subtitle: string;
  /** One name each, in the order they appear on the cover and the title page. */
  authors: string[];
  /** Language of the novel (not of the interface), as a BCP 47 code. */
  language: string;
  /** Words of this novel the spelling checker leaves alone, besides the names of the Story Bible. */
  dictionary: string[];
  /** Capitalised words of the text the writer said are not names to make cards of. */
  ignored_names: string[];
  /** The order the properties are shown in, by name; the others follow as the file has them. */
  property_order: string[];
  folders: {
    codex: string;
    research: string;
    laboratory: string;
    manuscript: string;
    views: string;
    templates: string;
  };
  /**
   * Note types by id. The id is what a note's `type` property holds; a note without one
   * takes the type of the Codex folder it is in.
   */
  types: Record<string, NoteType>;
  /** The novel's own calendar, for a world where dates are not ours. */
  calendar: CalendarSettings;
  /** Properties with a kind and allowed values, by name, shared by every note. */
  properties: Record<string, PropertyDef>;
  structure: {
    /** When true, the project is a series: the folders at the top of the manuscript are its books. */
    books: boolean;
    /** When true, the first level of folders in the manuscript are parts. */
    parts: boolean;
    part: LevelSettings;
    chapter: LevelSettings & {
      /** Restart chapter numbers at each part. */
      restartEachPart: boolean;
    };
  };
  /** Writing goals, shared by everyone working on the novel; 0 or "" means none. */
  goals: {
    /**
     * What the goals count, and what the status bar, the tree and the writing log show:
     * words, or characters with spaces included. It also gives the unit of the `goal`
     * property of scenes and chapters. Files written before it existed counted words.
     */
    unit: PageUnit;
    /** Length of the finished novel, in the unit. */
    words: number;
    /** Date to finish by, as YYYY-MM-DD. */
    deadline: string;
    /** Words (or characters) to write each day. */
    daily: number;
    /** Days of the week given to writing, 1 (Monday) to 7 (Sunday); the others are rest days. */
    days: number[];
  };
  /** The generated cover, shown among recent projects and, if chosen, in DOCX, PDF and EPUB. */
  cover: CoverSettings;
  tree: {
    /** The property whose value colours the dot beside each scene; "" is the stage of work. */
    dot: string;
    /** Colours chosen for the dots, by property and value (in lower case), as #rrggbb. */
    colors: Record<string, Record<string, string>>;
  };
  /**
   * The gamebook module, off for a novel. When on, the manuscript folder holds numbered
   * paragraphs written as the Obsidian plugin «Librogame» writes them.
   */
  gamebook: GamebookSettings;
  /** What makes a page in the statistics and the export summary. */
  pages: {
    /** Characters (spaces included) or words. */
    unit: PageUnit;
    size: number;
  };
  /** What the statistics on style look for, and how fast a reader is taken to read. */
  style: {
    /** A sentence is long above this many words. */
    longSentence: number;
    /** A word used again within this many words is a repetition. */
    repetitionWindow: number;
    /** Words read in a minute, for the reading time. */
    readingSpeed: number;
  };
  export: {
    /** The format chosen last on the export page. */
    format: ExportFormat;
    /** Identifies the ebook across exports, so readers see a new version and not a new book. */
    epubId: string;
    /** The ebook's stylesheet when it is not the default one. */
    epubCss: string;
    /** The generated cover opens the exported book (DOCX, PDF, EPUB). */
    cover: boolean;
    /** Layout of DOCX and PDF; EPUB takes the structure and headings from it. */
    docx: DocxSettings;
    /** Applied to the exported text only; the files keep what was typed. */
    typography: TypographySettings;
    paratext: ParatextSettings;
    /**
     * Revisions in CriticMarkup are accepted or rejected in the exported text, or kept: Word
     * then shows them as its own revisions and comments; the other formats accept them.
     */
    revisions: "accept" | "reject" | "keep";
    /** Export choices saved under a name, to go back to without setting them again. */
    profiles: Record<string, ExportProfile>;
  };
}

const LABELS: Record<string, { part: string; chapter: string; scene: string }> = {
  en: { part: "Part", chapter: "Chapter", scene: "Scene" },
  it: { part: "Parte", chapter: "Capitolo", scene: "Scena" },
  es: { part: "Parte", chapter: "Capítulo", scene: "Escena" },
  fr: { part: "Partie", chapter: "Chapitre", scene: "Scène" },
};

/** Folder names of a new project, in the language of the novel. */
const FOLDERS: Record<string, NovelSettings["folders"]> = {
  en: { codex: "Story Bible", research: "Research", laboratory: "Laboratory", manuscript: "Manuscript", views: "Views", templates: "Templates" },
  it: { codex: "Bibbia", research: "Ricerca", laboratory: "Laboratorio", manuscript: "Manoscritto", views: "Viste", templates: "Modelli" },
  es: { codex: "Biblia", research: "Investigación", laboratory: "Laboratorio", manuscript: "Manuscrito", views: "Vistas", templates: "Plantillas" },
  fr: { codex: "Bible", research: "Recherche", laboratory: "Laboratoire", manuscript: "Manuscrit", views: "Vues", templates: "Modèles" },
};

type TypeNames = Record<"character" | "place" | "object" | "event" | "group" | "plotline", [string, string, string[]]>;

/** Default types, with name, folder and suggested properties in the novel's language. */
const TYPES: Record<string, TypeNames> = {
  en: {
    character: ["Character", "Characters", ["role", "age", "appearance", "aliases"]],
    place: ["Place", "Places", ["region", "aliases"]],
    object: ["Object", "Objects", ["owner"]],
    event: ["Event", "Events", ["date", "place"]],
    group: ["Group", "Groups", ["members"]],
    plotline: ["Plotline", "Plotlines", ["status"]],
  },
  it: {
    character: ["Personaggio", "Personaggi", ["ruolo", "età", "aspetto", "aliases"]],
    place: ["Luogo", "Luoghi", ["regione", "aliases"]],
    object: ["Oggetto", "Oggetti", ["proprietario"]],
    event: ["Evento", "Eventi", ["data", "luogo"]],
    group: ["Gruppo", "Gruppi", ["membri"]],
    plotline: ["Trama", "Trame", ["stato"]],
  },
  es: {
    character: ["Personaje", "Personajes", ["papel", "edad", "aspecto", "aliases"]],
    place: ["Lugar", "Lugares", ["región", "aliases"]],
    object: ["Objeto", "Objetos", ["dueño"]],
    event: ["Evento", "Eventos", ["fecha", "lugar"]],
    group: ["Grupo", "Grupos", ["miembros"]],
    plotline: ["Trama", "Tramas", ["estado"]],
  },
  fr: {
    character: ["Personnage", "Personnages", ["rôle", "âge", "apparence", "aliases"]],
    place: ["Lieu", "Lieux", ["région", "aliases"]],
    object: ["Objet", "Objets", ["propriétaire"]],
    event: ["Événement", "Événements", ["date", "lieu"]],
    group: ["Groupe", "Groupes", ["membres"]],
    plotline: ["Intrigue", "Intrigues", ["statut"]],
  },
};
const ICONS: Record<keyof TypeNames, string> = {
  character: "👤",
  place: "📍",
  object: "🗝",
  event: "📅",
  group: "👥",
  plotline: "🧵",
};

export function defaultTypes(language: string): Record<string, NoteType> {
  const names = TYPES[language.slice(0, 2)] ?? TYPES.en;
  const types: Record<string, NoteType> = {};
  for (const [id, [name, folder, properties]] of Object.entries(names)) {
    types[id] = { name, folder, icon: ICONS[id as keyof TypeNames], properties: [...properties] };
  }
  return types;
}

/** Types as written in dante.yaml, each completed and checked; the defaults when missing. */
function parseTypes(value: unknown, language: string): Record<string, NoteType> {
  if (!isObject(value)) return defaultTypes(language);
  const types: Record<string, NoteType> = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!isObject(raw)) continue;
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : id;
    types[id] = {
      name,
      folder: typeof raw.folder === "string" && raw.folder.trim() ? raw.folder.trim() : name,
      icon: typeof raw.icon === "string" ? raw.icon : "",
      properties: Array.isArray(raw.properties) ? raw.properties.filter((p): p is string => typeof p === "string") : [],
    };
  }
  return types;
}

/** Kinds for the default types' suggested properties: age, date, place, owner. */
const PROPERTY_NAMES: Record<string, [string, string, string, string]> = {
  en: ["age", "date", "place", "owner"],
  it: ["età", "data", "luogo", "proprietario"],
  es: ["edad", "fecha", "lugar", "dueño"],
  fr: ["âge", "date", "lieu", "propriétaire"],
};

/** The languages a novel can be written in, with Dante's names for its folders and labels. */
export const NOVEL_LANGUAGES: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "it", name: "Italiano" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
];

/** The property a scene's stage of work goes in, and its stages: the starting board's columns. */
const STATUS: Record<string, [string, string[]]> = {
  en: ["status", ["idea", "draft", "revised", "done"]],
  it: ["stato", ["idea", "bozza", "rivista", "finita"]],
  es: ["estado", ["idea", "borrador", "revisada", "terminada"]],
  fr: ["statut", ["idée", "brouillon", "révisée", "terminée"]],
};

export function statusProperty(language: string): { name: string; values: string[] } {
  const [name, values] = STATUS[language.slice(0, 2)] ?? STATUS.en;
  return { name, values: [...values] };
}

const STATUS_NAMES = ["status", "stato", "estado", "statut"];

/**
 * The property that holds the stage of work of a scene in this project: the one of the
 * novel's language, or one with another of those names that the project already defines.
 */
export function projectStatus(settings: Pick<NovelSettings, "language" | "properties">): { name: string; values: string[] } {
  const status = statusProperty(settings.language);
  const own = Object.entries(settings.properties).find(([name, def]) => name === status.name || (def.kind === "text" && STATUS_NAMES.includes(name)));
  if (own) status.name = own[0];
  if (own && own[1].values.length) status.values = [...own[1].values];
  return status;
}

export function defaultPropertyDefs(language: string): Record<string, PropertyDef> {
  const [age, date, place, owner] = PROPERTY_NAMES[language.slice(0, 2)] ?? PROPERTY_NAMES.en;
  const status = statusProperty(language);
  return {
    // A new novel starts with what the starting views use: the stage of each scene and its point of view.
    [status.name]: { kind: "text", values: status.values, note_type: "" },
    pov: { kind: "link", values: [], note_type: "character" },
    [age]: { kind: "number", values: [], note_type: "" },
    [date]: { kind: "date", values: [], note_type: "" },
    [place]: { kind: "link", values: [], note_type: "place" },
    [owner]: { kind: "link", values: [], note_type: "character" },
  };
}

const SCENE_TEMPLATE: Record<string, string> = { en: "Scene", it: "Scena", es: "Escena", fr: "Scène" };

/** The name of the template of new scenes, in the Templates folder, in the novel's language. */
export function sceneTemplateName(language: string): string {
  return SCENE_TEMPLATE[language.slice(0, 2)] ?? SCENE_TEMPLATE.en;
}

export function defaultFolders(language: string): NovelSettings["folders"] {
  return { ...(FOLDERS[language.slice(0, 2)] ?? FOLDERS.en) };
}

/**
 * Folder names a project may already use instead of its language's: the English ones, the
 * app's base language, and the names of earlier versions.
 */
export function knownFolders(key: keyof NovelSettings["folders"]): string[] {
  return key === "codex" ? [FOLDERS.en.codex, "Codex", "Códex"] : [FOLDERS.en[key]];
}

/** "Ada Rossi e Bruno Neri", joined as the novel's language joins a list. */
export function byline(authors: string[], language = "en"): string {
  const names = authors.map((a) => a.trim()).filter(Boolean);
  try {
    return new Intl.ListFormat(language, { type: "conjunction" }).format(names);
  } catch {
    return names.join(", ");
  }
}

/** Surnames for a running header: "Rossi", or "Rossi, Neri". */
export function surnames(authors: string[]): string {
  return authors.map((a) => a.trim().split(/\s+/).pop() ?? "").filter(Boolean).join(", ");
}

export function defaultSettings(language = "en"): NovelSettings {
  const labels = LABELS[language.slice(0, 2)] ?? LABELS.en;
  return {
    title: "",
    subtitle: "",
    authors: [],
    dictionary: [],
    ignored_names: [],
    property_order: [],
    language,
    folders: defaultFolders(language),
    types: defaultTypes(language),
    calendar: emptyCalendar(),
    properties: defaultPropertyDefs(language),
    structure: {
      books: false,
      parts: false,
      part: { numbering: "roman", showLabel: true, label: labels.part, showTitle: true, separator: ": " },
      chapter: {
        numbering: "arabic",
        showLabel: true,
        label: labels.chapter,
        showTitle: true,
        separator: ": ",
        restartEachPart: false,
      },
    },
    // Italian writers and publishers measure in characters; the others in words.
    goals: { unit: language.startsWith("it") ? "characters" : "words", words: 0, deadline: "", daily: 0, days: [1, 2, 3, 4, 5, 6, 7] },
    cover: { template: "", palette: "", image: "", show: { title: true, subtitle: true, authors: true }, textColor: "", outlineColor: "" },
    tree: { dot: "", colors: {} },
    gamebook: defaultGamebook(language),
    pages: { unit: "characters", size: 1800 },
    style: { longSentence: 40, repetitionWindow: 30, readingSpeed: 230 },
    export: {
      format: "docx",
      epubId: "",
      epubCss: "",
      cover: false,
      docx: {
        profile: "manuscript",
        pageSize: "a4",
        pageWidth: 21,
        pageHeight: 29.7,
        font: "Times New Roman",
        fontSize: 12,
        lineSpacing: 2,
        indent: 1.27,
        sceneSeparator: "#",
        lineSign: LINE_SIGN,
        titlePage: true,
        toc: false,
        header: true,
        facing: false,
        rightPage: true,
        partBreak: "pageBreak",
        chapterBreak: "pageBreak",
        sceneBreak: "characters",
        scene: { numbering: "none", showLabel: false, label: labels.scene, showTitle: false, separator: ". " },
        sceneNumbersRestart: true,
        omitSingleSceneHeading: true,
        headings: defaultHeadings({ profile: "manuscript", fontSize: 12, lineSpacing: 2 }, false),
        margins: { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 },
      },
      typography: {
        // Dialogue leaves as it was typed until the author picks a convention.
        quotes: "keep",
        apostrophes: true,
        ellipsis: true,
        spaces: true,
        dialogueDash: "em",
        whileTyping: true,
      },
      paratext: {
        dedication: "",
        epigraph: "",
        epigraphSource: "",
        authorNote: "",
        acknowledgements: "",
        colophon: "",
      },
      revisions: "accept",
      profiles: {},
    },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The dots' colours as written in dante.yaml, keeping only real colours. */
function parseDotColors(value: unknown): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  if (!isObject(value)) return out;
  for (const [property, colors] of Object.entries(value)) {
    if (!isObject(colors)) continue;
    const own: Record<string, string> = {};
    for (const [v, color] of Object.entries(colors)) if (hexColor(color)) own[v.toLowerCase()] = hexColor(color);
    if (Object.keys(own).length) out[property] = own;
  }
  return out;
}

/** The gamebook's box types as written in dante.yaml; the plugin's six when there are none. */
function parseBoxTypes(value: unknown, language: string): BoxType[] {
  if (!Array.isArray(value)) return defaultBoxTypes(language);
  const out: BoxType[] = [];
  for (const item of value) {
    if (!isObject(item) || typeof item.emoji !== "string" || !item.emoji.trim()) continue;
    const text = (key: string) => (typeof item[key] === "string" ? (item[key] as string) : "");
    const id = text("id").trim() || `box${out.length + 1}`;
    if (out.some((b) => b.id === id)) continue;
    out.push({ id, emoji: item.emoji.trim(), name: text("name") || id, color: hexColor(text("color")) || "#888888", text: text("text"), property: text("property").trim(), ending: item.ending === true });
  }
  return out.length ? out : defaultBoxTypes(language);
}

/** Fills what the file leaves out with defaults, recursively. */
function merge<T>(defaults: T, value: unknown): T {
  if (!isObject(defaults) || !isObject(value)) {
    return value === undefined || value === null || typeof value !== typeof defaults ? defaults : (value as T);
  }
  const out: Record<string, unknown> = { ...defaults };
  for (const key of Object.keys(defaults)) out[key] = merge((defaults as Record<string, unknown>)[key], value[key]);
  return out as T;
}

export function parseSettings(text: string): NovelSettings {
  const doc = parseDocument(text);
  const raw = doc.errors.length === 0 ? doc.toJS() : {};
  const language = isObject(raw) && typeof raw.language === "string" ? raw.language : "en";
  const settings = merge(defaultSettings(language), raw);
  // Types are a free list: the user's replace the defaults instead of being merged into them.
  settings.types = parseTypes(isObject(raw) ? raw.types : undefined, language);
  settings.properties = parsePropertyDefs(isObject(raw) ? raw.properties : undefined);
  settings.calendar = parseCalendar(isObject(raw) ? raw.calendar : undefined);
  settings.gamebook.boxes = parseBoxTypes(isObject(raw) && isObject(raw.gamebook) ? raw.gamebook.boxes : undefined, language);
  if (!Number.isInteger(settings.gamebook.start) || settings.gamebook.start < 1) settings.gamebook.start = 1;
  if (!(settings.gamebook.short >= 0)) settings.gamebook.short = 400;
  const gx = settings.gamebook.export;
  // A book that set only "each paragraph on a new page" keeps it in the export.
  if (!(isObject(raw) && isObject(raw.gamebook) && isObject(raw.gamebook.export)) && !settings.gamebook.onePerPage) gx.separator = "blankLine";
  if (!["number", "numberTitle"].includes(gx.heading)) gx.heading = "number";
  if (!["center", "left"].includes(gx.align)) gx.align = "center";
  if (!["pageBreak", "blankLine", "characters"].includes(gx.separator)) gx.separator = "pageBreak";
  if (!["color", "gray", "none"].includes(gx.boxes)) gx.boxes = "color";
  if (!(gx.size >= 6 && gx.size <= 72)) gx.size = 18;
  if (!(gx.indent >= 0 && gx.indent <= 5)) gx.indent = 0.5;
  if (!(gx.spacing >= 0 && gx.spacing <= 48)) gx.spacing = 0;
  if (!(gx.boxSize >= 0 && gx.boxSize <= 48)) gx.boxSize = 0;
  if (typeof gx.numberFont !== "string") gx.numberFont = "";
  settings.tree.colors = parseDotColors(isObject(raw) && isObject(raw.tree) ? raw.tree.colors : undefined);
  // Saved export profiles are a free list: each is completed with the usual choices.
  const profiles = isObject(raw) && isObject(raw.export) && isObject(raw.export.profiles) ? raw.export.profiles : {};
  settings.export.profiles = {};
  for (const [name, value] of Object.entries(profiles)) {
    if (!name.trim() || !isObject(value)) continue;
    const base = defaultSettings(language).export;
    const profile = merge<ExportProfile>({ format: base.format, cover: base.cover, docx: base.docx }, value);
    if (!EXPORT_FORMATS.includes(profile.format)) profile.format = "docx";
    profile.docx.lineSpacing = within(profile.docx.lineSpacing, LINE_SPACING.min, LINE_SPACING.max, 2);
    profile.docx.headings = parseHeadings(profile.docx, isObject(value.docx) ? value.docx.headings : undefined, settings.structure.parts);
    if (isObject(value.docx) && value.docx.pageSize === undefined && value.docx.profile === "typeset") profile.docx.pageSize = "a5";
    profile.docx.margins = parseMargins(profile.docx, isObject(value.docx) ? value.docx.margins : undefined);
    settings.export.profiles[name] = profile;
  }
  // Files written before several authors could be named had one "author" text.
  const authors = isObject(raw) ? raw.authors : undefined;
  settings.authors = Array.isArray(authors)
    ? authors.filter((a): a is string => typeof a === "string").map((a) => a.trim()).filter(Boolean)
    : isObject(raw) && typeof raw.author === "string"
      ? authorsOf(raw.author)
      : [];
  // Thresholds are whole numbers above zero; anything else goes back to the usual value.
  const usual = defaultSettings(language).style;
  for (const key of Object.keys(usual) as (keyof NovelSettings["style"])[]) {
    const value = Math.round(Number(settings.style[key]));
    settings.style[key] = value > 0 ? value : usual[key];
  }
  const words = (list: unknown) => (Array.isArray(list) ? [...new Set(list.filter((w): w is string => typeof w === "string").map((w) => w.trim()).filter(Boolean))] : []);
  settings.dictionary = words(isObject(raw) ? raw.dictionary : undefined);
  settings.ignored_names = words(isObject(raw) ? raw.ignored_names : undefined);
  const order = isObject(raw) && Array.isArray(raw.property_order) ? raw.property_order : [];
  settings.property_order = [...new Set(order.map((n) => String(n ?? "").trim()).filter(Boolean))];
  // Files written before chapterBreak existed said only whether chapters start a new page.
  const docx = isObject(raw) && isObject(raw.export) && isObject(raw.export.docx) ? raw.export.docx : {};
  if (docx.chapterBreak === undefined && docx.chapterNewPage === false) settings.export.docx.chapterBreak = "blankLine";
  // Files written before headings could be styled take the ones their layout had.
  settings.export.docx.lineSpacing = within(settings.export.docx.lineSpacing, LINE_SPACING.min, LINE_SPACING.max, 2);
  settings.export.docx.headings = parseHeadings(settings.export.docx, docx.headings, settings.structure.parts);
  if (!EXPORT_FORMATS.includes(settings.export.format)) settings.export.format = "docx";
  if (!(COVER_TEMPLATES as readonly string[]).includes(settings.cover.template)) settings.cover.template = "";
  if (!(settings.cover.palette in COVER_PALETTES)) settings.cover.palette = "";
  settings.cover.textColor = hexColor(settings.cover.textColor);
  settings.cover.outlineColor = hexColor(settings.cover.outlineColor);
  // The picture is a file of the project, by its path inside it.
  if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|^[a-z]:/i.test(settings.cover.image ?? "")) settings.cover.image = "";
  if (!(QUOTE_STYLES as readonly string[]).includes(settings.export.typography.quotes)) settings.export.typography.quotes = "keep";
  const days: unknown = settings.goals.days;
  settings.goals.days = Array.isArray(days)
    ? [...new Set(days.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort()
    : [1, 2, 3, 4, 5, 6, 7];
  const rawGoals = isObject(raw) && isObject(raw.goals) ? raw.goals : {};
  settings.goals.unit = rawGoals.unit === "characters" ? "characters" : "words";
  if (settings.pages.unit !== "words") settings.pages.unit = "characters";
  if (!(settings.pages.size > 0)) settings.pages.size = settings.pages.unit === "words" ? 250 : 1800;
  // Before the page size could be chosen, a typeset book was always A5.
  if (docx.pageSize === undefined && docx.profile === "typeset") settings.export.docx.pageSize = "a5";
  // Files written before the margins could be chosen take the ones their page had.
  settings.export.docx.margins = parseMargins(settings.export.docx, docx.margins);
  // Files written before the heading choices existed had a template such as "{label} {number}: {title}".
  const structure = isObject(raw) && isObject(raw.structure) ? raw.structure : {};
  for (const kind of ["part", "chapter"] as const) {
    const level = structure[kind];
    if (!isObject(level) || typeof level.pattern !== "string" || level.showTitle !== undefined) continue;
    const pattern = level.pattern;
    const target = settings.structure[kind];
    target.showLabel = pattern.includes("{label}");
    target.showTitle = pattern.includes("{title}");
    const between = /\{number\}([^{}]*)\{title\}/.exec(pattern);
    if (between) target.separator = between[1];
    if (!pattern.includes("{number}")) target.numbering = "none";
  }
  return settings;
}

/** Writes settings back into the existing YAML text, keeping comments and unknown keys. */
export function serializeSettings(settings: NovelSettings, previous = ""): string {
  let doc = parseDocument(previous);
  if (doc.errors.length > 0 || !isObject(doc.toJS() ?? {})) doc = parseDocument("");
  const write = (path: string[], value: unknown) => {
    // Types are written whole, so a removed type disappears from the file too.
    if (path.length === 1 && path[0] === "types") {
      doc.setIn(path, doc.createNode(value));
      return;
    }
    // Colours are written whole too, so a colour set back to its default leaves the file.
    if (path.length === 2 && path[0] === "tree" && path[1] === "colors") {
      if (Object.keys(value as object).length) doc.setIn(path, doc.createNode(value));
      else doc.deleteIn(path);
      return;
    }
    // A calendar is in the file once it has been made, and is written whole.
    if (path.length === 1 && path[0] === "calendar") {
      const calendar = value as CalendarSettings;
      if (calendar.enabled || calendar.months.length || calendar.weekdays.length || calendar.eras.length) doc.setIn(path, doc.createNode(serializeCalendar(calendar)));
      else doc.deleteIn(path);
      return;
    }
    // The gamebook's settings stay out of a novel's file until the module is turned on.
    if (path.length === 1 && path[0] === "gamebook") {
      const gamebook = value as GamebookSettings;
      if (!gamebook.enabled && !doc.hasIn(["gamebook"])) return;
      doc.setIn(path, doc.createNode(gamebook));
      return;
    }
    // Saved export profiles are written whole, so a deleted one leaves the file.
    if (path.length === 2 && path[0] === "export" && path[1] === "profiles") {
      if (Object.keys(value as object).length) doc.setIn(path, doc.createNode(value));
      else doc.deleteIn(path);
      return;
    }
    // The novel's own words leave the file with the last of them.
    if (path.length === 1 && (path[0] === "dictionary" || path[0] === "ignored_names" || path[0] === "property_order")) {
      if ((value as string[]).length) doc.setIn(path, doc.createNode(value));
      else doc.deleteIn(path);
      return;
    }
    if (path.length === 1 && path[0] === "properties") {
      const defs = serializePropertyDefs(value as Record<string, PropertyDef>);
      if (Object.keys(defs).length) doc.setIn(path, doc.createNode(defs));
      else doc.deleteIn(path);
      return;
    }
    if (isObject(value)) {
      for (const [k, v] of Object.entries(value)) write([...path, k], v);
    } else {
      doc.setIn(path, value);
    }
  };
  write([], settings);
  doc.deleteIn(["author"]);
  return doc.toString({ lineWidth: 0 });
}
