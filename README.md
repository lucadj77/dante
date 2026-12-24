# Dante

A light writing app for novelists. A project is just a folder of Markdown files, so the
same novel opens in Obsidian, in Claude Code or in any text editor, and can be shared
through Google Drive or Dropbox.

How to use it is explained in the [user guide](docs/guide.md) ([guida](docs/guida.md)), with a shorter
[first steps](docs/first-steps.md) page ([primi passi](docs/primi-passi.md)) and the list of
changes in each version ([what's new](docs/whats-new.md), [novità](docs/novita.md)). The same
pages are in the app's Help.

Dante runs as a desktop app for macOS, Windows and Linux and, with the same
code, as a web app in Chromium browsers (<https://dante.lucadj.eu/app/>). The presentation site, <https://dante.lucadj.eu>, is built from `site/`.

## A project on disk

```text
My novel/
├── dante.yaml                  novel settings
├── Story Bible/  Research/  Laboratory/  Views/  Templates/
└── Manuscript/
    ├── 000 Prologue/
    │   ├── 000 Prologue.md     folder note: kind: prologue
    │   └── 010 The call.md     scene
    ├── 010 Homecoming/         a part (when parts are on)
    │   ├── 010 Homecoming.md
    │   └── 010 Return/         a chapter
    │       ├── 010 Arrival.md
    │       └── 020 The house.md
    └── 900 Epilogue/
```

- The numeric prefix only sets the order. Moving an item renames as few files as possible
  and updates the wikilinks that pointed to anything that moved.
- A folder's properties live in a note with the folder's own name (`kind`, and anything else).
- Scene properties are YAML frontmatter, as in Obsidian.
- Displayed chapter and part headings ("Chapter 3: The letter") are computed from `dante.yaml`.
- Any note can have a type (character, place, plotline…) through its `type` property; a note
  without one takes the type of the Story Bible folder it is in (`Story Bible/Characters/`). Types are
  defined in `dante.yaml` under `types`, each with a name, a Story Bible folder, an icon and
  suggested properties. `Templates/<type name>.md` is the starting text of a new note of that
  type; `{{title}}` and `{{date}}` are filled in.

## Importing from Word and Scrivener

"Import from Word…" on the start screen makes a new project from a `.docx` file
(`src/lib/core/import/`). Word's heading styles decide the structure: with three levels,
parts, chapters and titled scenes; with two, parts and chapters when the first level reads
like parts ("Part One", "Parte prima"; a prologue or epilogue may stand beside them),
otherwise chapters and titled scenes; with one, chapters. Inside a chapter a line of only
`***`, `* * *`, `#`, `§` or similar starts a new scene. The "Title" style and the
document's properties give the title and author. Bold, italic and strikethrough become
Markdown; deleted text of tracked changes is left out. "Chapter 3: Home" keeps "Home" as
its title, since Dante numbers chapters itself. The Word file is only read. A preview shows
the parts, chapters and scenes found before anything is written, and the book can go into a
new project or an existing one.

"Import from Scrivener…" reads a Scrivener 2 or 3 project (the `.scriv` folder in the desktop
app, a zip of it in the browser): the Draft folder's items become parts, chapters and scenes
by depth, their RTF text becomes Markdown (bold, italic, strikethrough, highlight, alignment)
and Scrivener's synopses become the `synopsis` property (`src/lib/core/import/scrivener.ts`).

## Export folder, Markdown and covers

- Exports are written to the project's `export/` folder, named
  `Author_Title_YYYY-MM-DD-HH-mm.ext` (words joined by `_`, several authors one after the
  other), so earlier versions stay next to the new one; "Save somewhere else…" still asks
  for a place. The button at the top of the Export page opens the folder. Dante leaves
  the folder out of links, searches and statistics.
- Markdown is a fourth format: one `.md` file with title, subtitle, author and language as
  properties, then parts, chapters and scenes as headings, with comments removed and
  revisions settled.
- Each project has a simple generated cover: authors at the top, title in the middle,
  abstract shapes behind. Twelve shape templates and eighteen palettes are offered when
  creating the project and in Settings, kept in `dante.yaml` as `cover: {template,
  palette}`; nothing else is stored, so the cover follows title and authors. It is the
  thumbnail of recent projects and, with "Open the book with the cover"
  (`export.cover`), the first page of the Word file and the EPUB (as PNG) and of the PDF.
- A novel can have several authors: `authors:` is a list in `dante.yaml` (an older
  `author:` text is read and split on commas and "e"/"and"). Exports join them as the
  novel's language joins a list ("Ada Rossi e Bruno Neri"), the EPUB lists each creator.

## Development

Requirements: Node 22, Rust, and the [Tauri system dependencies](https://v2.tauri.app/start/prerequisites/).

```sh
npm install
npm run tauri dev     # desktop app
npm run dev           # browser only, with the sample project
npm test              # core logic tests
npm run test:e2e      # interface tests in Chromium, on the web build with the sample project
npm run check         # type checking
cd src-tauri && cargo test
```

The project logic (`src/lib/core`) has no dependency on Tauri or the interface and is
tested against an in-memory filesystem. The interface tests (`e2e/`, Playwright) open the
sample project, write, add a scene, export to Word and use a view; the first run needs
`npx playwright install chromium`. The code must keep working in Safari 15.4 and later
(macOS 10.15): `src/lib/core/tests/compatibility.test.ts` checks for syntax and APIs it
lacks.

Versions follow semver, with stable and beta channels: the number is in `package.json`
(`tauri.conf.json` points to it), written by the Release workflow, which tags the commit and
starts Builds on the tag. The Rust side (`src-tauri/src/files.rs`) only
reads, writes, renames and watches files inside the opened folder.

## Builds

The Builds workflow (`.github/workflows/builds.yml`) builds two macOS `.dmg` (Apple Silicon
and Intel, not signed), a Windows installer, a portable Windows zip, and a Linux AppImage,
`.deb` and `.rpm`. Started by Release on a tag `v<version>`, it publishes them as that
release, with the `latest.json` the automatic update reads, and then the web version on
GitHub Pages. Started by hand on a branch, it only keeps them as artifacts of the run.

The portable copy is `Dante.exe` next to a `dante-data` folder: when that folder exists
beside the program, the web view keeps its data there (settings, recent projects), so the
folder can be carried on a USB stick. Without it, data goes to the user's profile as usual.

## License

Dante is free software, released under the [GNU Affero General Public License v3.0 or
later](LICENSE). You can use it, study it, change it and share it; a modified version you
distribute, or offer to others over a network, must stay under the same license and make
its source code available. Versions up to 1.2.1 were published under the MIT license.
