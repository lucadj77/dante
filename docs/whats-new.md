# What's new in Dante

What changes in each version of Dante, newest first. The same notes appear on the version's page on GitHub and in the update notice inside Dante. In Italian: [Novità](novita.md).

## Next version

### New

### Changed

### Fixed

## 1.4.0 · January 2, 2027

### New

- **OpenDyslexic**: it is among the editor fonts, already inside Dante (Settings > The text in the editor).
- **Invented calendars**: a novel can have a calendar of its own, with months, days of the week, eras, hours and minutes. Months can be longer or shorter every so many years or in given years. The notes' dates, the timeline and sorting follow it (Settings > Calendar).
- **Dates that do not add up**: the checks before handing in point at dates that do not exist, at what ends before it starts, and at scenes set before the one that precedes them.
- **Presences**: a new view shows in which scenes, chapters or parts characters, places and objects appear, and how many times.
- **Graph of relationships**: the cards of the Story Bible joined by their links, with the name of the relationship on the line. Relationships can be added from the graph too, one way or both, and a colour surrounds groups such as families.
- **Ages of the characters**: a view says how old each character is in each scene, from the dates of birth and death: in years, months or days, for the characters you choose.
- **Time in dates**: a date can have a time, and scenes of the same day are sorted by time as well.
- **Order of the properties**: **Reorder**, in the Properties panel, decides the order they are shown in across the novel; when there are many there is also a field to search them.
- **The open scene in the tree**: a button at the top of the tree shows where the scene you are reading is.
- **Story outlines**: three acts, hero's journey, seven points or Save the Cat. A view shows which moments have a scene, which are missing and where in the novel they fall.
- **Names without a card**: from the Story Bible, Dante lists the names that come back in the manuscript and have no card yet; you choose whether to make the card, add them as other names of one there is, finding it as you type, or set them aside. It also opens after an import.
- **Facing pages for printing.** When exporting to Word and PDF the margins mirror each other on the left and right page, the headers alternate and chapters can always open on the right.
- **Importing an ebook.** **Import from another format…** and **Import** in the manuscript read EPUB files too: chapters from the table of contents, italics, notes and lists, with the same preview as Word documents.
- **Essential view.** In **Settings > Appearance**, or from **More**, Dante shows only what you need to write. The rest is reached from the commands of the search (`>`) and comes back with a click.
- **Series of novels**: several books in one project, with the same Story Bible. In **Settings** > **Series** you turn the novel into the first book, add new ones or bring in a novel from another project, merging the cards they have in common. Each book has its own chapter numbers, goals, cover and export; views and statistics can be about one book or the whole series.
- **Pick up where you were**: when you open a novel again, Dante goes back to the scene and the view (scene, chapter or novel) you left it in on that computer, instead of starting from the first scene.
- **Backups while you write**: on the computer, besides at closing, Dante can make a backup every so many minutes while the project is open, only if something changed. It is turned on in Settings › Backups by choosing the interval; at first it is off.
- **Quick note**: a command makes at once a note with date and time in the "Quick notes" folder of the Laboratory and opens it. On a phone it is in the More menu; on the computer write `> quick` in the search.
- **Word with real revisions and comments**: in the Word export you can keep the pending revisions and the comments. Whoever opens the file in Word finds them as tracked changes to accept or reject and as comments in the margin, with the name of who wrote them.
- **Bringing back a file corrected in Word**: when the exported file comes back corrected, **Export** > **Bring back a file corrected in Word…** writes the differences into the scenes as revisions to accept or reject, with the comments of who corrected. It works even if whoever corrects did not use Word's tracked changes.
- **Lenses for rereading**: from the **More** menu of the manuscript, **Reread highlighting** colours the dialogue, the close repetitions or the long sentences in the text, one thing at a time.
- **Checks before handing in**: in the Statistics, a list of things to look at before sending the novel: empty scenes or scenes without a synopsis, open comments and revisions, chapters out of scale, names written two ways, characters who go missing for long, cards never used. Each line opens the right place.
- **Outline and Story Bible to export**: in **Export**, **What to export** also makes the outline (chapters and scenes with synopsis, status and length) and the Story Bible (the cards by type, with properties and text), in Word, PDF, EPUB or Markdown.
- **Reading aloud**: from the **More** menu of the manuscript, **Read aloud from here** has the system's voice read the scene, with the sentence being read highlighted, pause and speed.

### Changed

- **Lighter sync**: on a computer Dante reads again only the files changed since the last sync with Google Drive, no longer the whole novel every time.
- **Views follow names**: when you rename or move a card or a folder, the views that mention it are updated.
- **Guide**: the chapter about opening the project with another program is gone. The novel is still a folder of Markdown files, which open in any text editor.
- **Safer saving**: on the computer each file is written all the way to the disk before it takes the place of the one before, so a sudden shutdown cannot leave a scene empty.
- **License**: from this version Dante is released under the GNU AGPL 3.0 or later, instead of MIT. Nothing changes for writers: Dante stays free and its code stays public. Anyone who distributes a modified version, or offers it over a network, must publish its code under the same license.

### Fixed

- The search opened again after a command (`>`) still showed the previous command, and the new text ended up after it.
- Windows close with Esc also after pressing a button that then goes away, such as **Connect Google Drive**.
- On a phone the notices, such as the one on updates, no longer cover the bar of the sections at the bottom.
- In full screen the bars and the panels no longer hide by themselves if the mouse stops while they are still coming in.
- **Menu of the cards**: in the Story Bible, Open, Open beside and Delete from the right click on a card now work.
- **Mac, no more Keychain password after every update**: the Google Drive sign-in now stays in a file in Dante's data folder that only your user can read. On the first start of this version macOS asks for the password one last time, to move the sign-in; if you refuse, just connect Google Drive again.
- **Sync with Google Drive**: if you were writing in a scene just as Dante was syncing it, and that scene had also changed on another device, the text you had just written could be replaced by the version on Drive. Dante now checks the file again before touching it: if it changed, it is left as it is and compared at the next sync.
- **Underlined names**: in a scene with a comment or a revision in the middle of a line, the underlining of the Story Bible's names and their exclusion from the spelling checker could stop working. They now stay on.
- **Sentences broken at abbreviations**: reading aloud stopped after “Mr.”, “Dr.” or “sig.”, as if the sentence had ended. It now reads the sentence whole, and the statistics and the highlighting of long sentences count sentences correctly too.
- **Corrections from Word, a single click**: in **Bring back a file corrected in Word…**, **Write the revisions into the scenes** works at the first click, also right after typing the name for unsigned changes.

## 1.4.0-beta.3 · January 1, 2027

### New

- **OpenDyslexic**: it is among the editor fonts, already inside Dante (Settings > The text in the editor).
- **Invented calendars**: a novel can have a calendar of its own, with months, days of the week, eras, hours and minutes. Months can be longer or shorter every so many years or in given years. The notes' dates, the timeline and sorting follow it (Settings > Calendar).
- **Dates that do not add up**: the checks before handing in point at dates that do not exist, at what ends before it starts, and at scenes set before the one that precedes them.
- **Presences**: a new view shows in which scenes, chapters or parts characters, places and objects appear, and how many times.
- **Graph of relationships**: the cards of the Story Bible joined by their links, with the name of the relationship on the line. Relationships can be added from the graph too, one way or both, and a colour surrounds groups such as families.
- **Ages of the characters**: a view says how old each character is in each scene, from the dates of birth and death: in years, months or days, for the characters you choose.
- **Time in dates**: a date can have a time, and scenes of the same day are sorted by time as well.
- **Order of the properties**: **Reorder**, in the Properties panel, decides the order they are shown in across the novel; when there are many there is also a field to search them.
- **The open scene in the tree**: a button at the top of the tree shows where the scene you are reading is.
- **Story outlines**: three acts, hero's journey, seven points or Save the Cat. A view shows which moments have a scene, which are missing and where in the novel they fall.
- **Names without a card**: from the Story Bible, Dante lists the names that come back in the manuscript and have no card yet; you choose whether to make the card, add them as other names of one there is, finding it as you type, or set them aside. It also opens after an import.
- **Facing pages for printing.** When exporting to Word and PDF the margins mirror each other on the left and right page, the headers alternate and chapters can always open on the right.
- **Importing an ebook.** **Import from another format…** and **Import** in the manuscript read EPUB files too: chapters from the table of contents, italics, notes and lists, with the same preview as Word documents.
- **Essential view.** In **Settings > Appearance**, or from **More**, Dante shows only what you need to write. The rest is reached from the commands of the search (`>`) and comes back with a click.
- **Series of novels**: several books in one project, with the same Story Bible. In **Settings** > **Series** you turn the novel into the first book, add new ones or bring in a novel from another project, merging the cards they have in common. Each book has its own chapter numbers, goals, cover and export; views and statistics can be about one book or the whole series.

### Changed

- **Lighter sync**: on a computer Dante reads again only the files changed since the last sync with Google Drive, no longer the whole novel every time.
- **Views follow names**: when you rename or move a card or a folder, the views that mention it are updated.

### Fixed

- The search opened again after a command (`>`) still showed the previous command, and the new text ended up after it.
- Windows close with Esc also after pressing a button that then goes away, such as **Connect Google Drive**.
- On a phone the notices, such as the one on updates, no longer cover the bar of the sections at the bottom.
- In full screen the bars and the panels no longer hide by themselves if the mouse stops while they are still coming in.
- **Menu of the cards**: in the Story Bible, Open, Open beside and Delete from the right click on a card now work.

## 1.4.0-beta.2 · December 31, 2026

### Fixed

- **Mac, no more Keychain password after every update**: the Google Drive sign-in now stays in a file in Dante's data folder that only your user can read. On the first start of this version macOS asks for the password one last time, to move the sign-in; if you refuse, just connect Google Drive again.

## 1.4.0-beta.1 · December 31, 2026

### New

- **Pick up where you were**: when you open a novel again, Dante goes back to the scene and the view (scene, chapter or novel) you left it in on that computer, instead of starting from the first scene.
- **Backups while you write**: on the computer, besides at closing, Dante can make a backup every so many minutes while the project is open, only if something changed. It is turned on in Settings › Backups by choosing the interval; at first it is off.
- **Quick note**: a command makes at once a note with date and time in the "Quick notes" folder of the Laboratory and opens it. On a phone it is in the More menu; on the computer write `> quick` in the search.
- **Word with real revisions and comments**: in the Word export you can keep the pending revisions and the comments. Whoever opens the file in Word finds them as tracked changes to accept or reject and as comments in the margin, with the name of who wrote them.
- **Bringing back a file corrected in Word**: when the exported file comes back corrected, **Export** > **Bring back a file corrected in Word…** writes the differences into the scenes as revisions to accept or reject, with the comments of who corrected. It works even if whoever corrects did not use Word's tracked changes.
- **Lenses for rereading**: from the **More** menu of the manuscript, **Reread highlighting** colours the dialogue, the close repetitions or the long sentences in the text, one thing at a time.
- **Checks before handing in**: in the Statistics, a list of things to look at before sending the novel: empty scenes or scenes without a synopsis, open comments and revisions, chapters out of scale, names written two ways, characters who go missing for long, cards never used. Each line opens the right place.
- **Outline and Story Bible to export**: in **Export**, **What to export** also makes the outline (chapters and scenes with synopsis, status and length) and the Story Bible (the cards by type, with properties and text), in Word, PDF, EPUB or Markdown.
- **Reading aloud**: from the **More** menu of the manuscript, **Read aloud from here** has the system's voice read the scene, with the sentence being read highlighted, pause and speed.

### Changed

- **Guide**: the chapter about opening the project with another program is gone. The novel is still a folder of Markdown files, which open in any text editor.
- **Safer saving**: on the computer each file is written all the way to the disk before it takes the place of the one before, so a sudden shutdown cannot leave a scene empty.
- **License**: from this version Dante is released under the GNU AGPL 3.0 or later, instead of MIT. Nothing changes for writers: Dante stays free and its code stays public. Anyone who distributes a modified version, or offers it over a network, must publish its code under the same license.

### Fixed

- **Sync with Google Drive**: if you were writing in a scene just as Dante was syncing it, and that scene had also changed on another device, the text you had just written could be replaced by the version on Drive. Dante now checks the file again before touching it: if it changed, it is left as it is and compared at the next sync.
- **Underlined names**: in a scene with a comment or a revision in the middle of a line, the underlining of the Story Bible's names and their exclusion from the spelling checker could stop working. They now stay on.

## 1.3.0 · December 28, 2026

### New

- **DanteSync folder protected**: on the computer Dante no longer opens a novel from the DanteSync folder of Google Drive for desktop, which it uses for syncing, and says what to open instead. A browser cannot notice, as it does not see the folder's path.
- **Long press menus**: on a phone or tablet, keeping your finger still on a scene, a chapter, a file or a Bible card opens the menu a right click opens on a computer. From there Move up and Move down reorder scenes without dragging.
- **Sync on iPhone and iPad**: “Sync now” gave “popup_failed_to_open” when Google had to ask for access again, because Safari blocks Google's window unless it opens right after the tap. Now it opens at once.
- **Automatic sync and backups on Drive**: Dante syncs the projects linked to Google Drive by itself when you open them, after your changes and when you close them or switch to another app, as you choose in Settings › Google Drive. Every day Drive makes a backup of the project in DanteSync › Backups (the last 5 are kept), which you can bring back from the cloud as a project of its own. In the browser there is also **Sign out and erase everything**, for devices that are not yours.
- **Panels with a finger**: on a phone and on a tablet held upright the side panels open when you slide a finger from the left or right edge inwards, and close when you slide it back.
- **Guide, phones and tablets**: the chapter “Dante in the browser” explains step by step how to use Dante on an iPhone, an iPad and Android: adding it to the Home Screen, opening a novel from Google Drive, creating a new one and updating.
- **Bible icons**: the default kinds (character, place, object, event, group, plotline) have line icons instead of emoji, in the Bible, in the files and in the sheets beside the text. An icon you chose yourself stays as it is.
- **Lengths in the tree**: beside every scene, chapter and part of the Manuscript is its length. Turn them off from More › Lengths in the tree.
- **Lighter bar above the text**: Scene, Chapter and Novel, Focus, Full screen, the text size and More stay, with their names beside the icons. Typewriter, the highlighted line and the underlining of the Bible's names have moved into the More menu.
- **Chapter opening as in a book**: in the Manuscript, above the first paragraph of a chapter or a part, the number stands small and spaced (CHAPTER 1) with the title below it, larger. A click on the title renames it as before.
- **Cards style**: in Settings › Appearance choose between the plain style, with flat panels as so far, and the cards style, where the page, the toolbar and the sections of the properties panel stand on separate sheets with round corners.
- **Settings from the start screen**: the Settings button, beside the example and the help, opens Dante's settings (appearance, text, writing, shortcuts, updates) with no novel open.
- **Phone, settings as a list**: as in the phone's own settings, the list of sections comes first; tapping one opens it full screen, with ‹ Settings to go back to the list.
- **New project on the phone and in the browser**: in Safari, Firefox, on the phone and the tablet the start screen offers New project; the novel stays in the browser and you can sync it with Google Drive. An imported book now stays too, instead of vanishing when the page closes.
- **Phone, fields within the screen**: drop-down lists, shortcuts and the other long rows of the settings no longer run off the screen.
- **Phone, bar at the bottom**: Search, Manuscript, Bible, Notes and Tables stay; Statistics, Export, Help, Google Drive, Trash, Settings and Close project wait behind ⋯. The counts at the foot keep to one line and the board shows one column at a time, a swipe away from the next.
- **Web version, updates on the phone**: coming back to Dante after a few minutes, it checks for a new version and shows the notice with Update, which saves and reloads once. No more closing and reopening the app.
- **Phone, cards and notes**: the formatting bar shows only with the keyboard open, the title keeps to one line and the Move, Copy and Delete buttons wait behind ⋯.
- **Phone, more room to read**: while reading, the bar at the top and the counts at the foot slip away as the text scrolls down and come back as soon as it scrolls up. The warning of the conflict copies becomes an icon with the number.
- **Phone, sections fit the screen**: the Bible, Statistics, Tables and boards and Export fit the phone's width. The list of views becomes a strip above the view that scrolls sideways, and wide tables scroll sideways on their own.
- **Faster Google Drive**: Dante sends and fetches several files at once and shows how far it got (“120 of 340 files”).
- **Projects on Drive**: on the start screen, on the phone, the tablet and in Safari or Firefox, open a novel synced to Google Drive from another device. Dante keeps it in the browser and syncs it with the cloud.
- **Google Drive (in testing)**: the cloud button syncs the project with the DanteSync folder of your Google Drive. Changes made on two devices are merged; when they touch the same place, Drive's stays in a copy beside it. Dante sees only the files it makes.
- **Phone, reading and writing**: with the keyboard closed the Manuscript shows only the text; the toolbars come out from the ⋯ button at the top. The buttons of the panels are bigger and coloured.
- **Tablets and narrow windows**: below 1080 points of width the text fills the window and the side panels open over the text, one at a time. With touch, buttons and the rows of the tree are at least 44 points high. Nothing changes on a computer.
- **Phone**: below 700 points the sections move to a bar along the bottom. With the keyboard open the text stays above it with the cursor in view, and the formatting bar sits on the keyboard with a button that closes it. The properties panel rises from the bottom. Nothing stays under the notch or the Dynamic Island, and with touch buttons are at least 44 × 44 points.

### Changed

- **Quotes from a phone keyboard**: the curly quotes and apostrophes that iPhone and iPad put in by themselves follow the novel's dialogue and typography rules, as straight ones do.
- **Pages in the repository**: the guide no longer points to the testers' page, the release procedure and the skill for AI agents, which are no longer published. On the Italian site, the installation link leads to the guide's chapter on installing.
- **Website**: the section “In the browser, on tablets and phones” of dante.lucadj.eu explains how to add Dante to the Home Screen and connect Google Drive, with screenshots of an iPad and an iPhone. Search engines now find the site more easily.

### Fixed

- **Icon on iPhone**: added to the Home Screen, Dante showed a "D" instead of its icon. To get the right one, remove the icon from the Home Screen and add it again.
- **Full screen on iPad and phone**: without a mouse or Esc there was no way out. Now in full screen a small circle with an **×** sits at the top right, on every device.
- **Web version, starting after an update**: if the site changed while the browser was downloading the new version, Dante could stop starting (“Importing a module script failed”). Now it always takes the page from the site and, if a file is missing at the start, it throws away the copy kept by the browser and starts again by itself; the error screen also has a “Download Dante again and restart” button. The novels are not touched.
- **iPad and narrow windows**: in the settings and the export, Typography no longer runs off the screen; the preview goes under the choices when there is no room beside them, and the drop-down lists no longer grow wider than the page.
- **Phone, bar at the top**: the ⋯ button and the right panel's button sit on the right edge, no longer beside the section's name.

## 1.3.0-beta.2 · December 26, 2026

### Fixed

- **Icon on iPhone**: added to the Home Screen, Dante showed a "D" instead of its icon. To get the right one, remove the icon from the Home Screen and add it again.

## 1.3.0-beta.1 · December 25, 2026

### New

- **DanteSync folder protected**: on the computer Dante no longer opens a novel from the DanteSync folder of Google Drive for desktop, which it uses for syncing, and says what to open instead. A browser cannot notice, as it does not see the folder's path.
- **Long press menus**: on a phone or tablet, keeping your finger still on a scene, a chapter, a file or a Bible card opens the menu a right click opens on a computer. From there Move up and Move down reorder scenes without dragging.
- **Sync on iPhone and iPad**: “Sync now” gave “popup_failed_to_open” when Google had to ask for access again, because Safari blocks Google's window unless it opens right after the tap. Now it opens at once.
- **Automatic sync and backups on Drive**: Dante syncs the projects linked to Google Drive by itself when you open them, after your changes and when you close them or switch to another app, as you choose in Settings › Google Drive. Every day Drive makes a backup of the project in DanteSync › Backups (the last 5 are kept), which you can bring back from the cloud as a project of its own. In the browser there is also **Sign out and erase everything**, for devices that are not yours.
- **Panels with a finger**: on a phone and on a tablet held upright the side panels open when you slide a finger from the left or right edge inwards, and close when you slide it back.
- **Guide, phones and tablets**: the chapter “Dante in the browser” explains step by step how to use Dante on an iPhone, an iPad and Android: adding it to the Home Screen, opening a novel from Google Drive, creating a new one and updating.
- **Bible icons**: the default kinds (character, place, object, event, group, plotline) have line icons instead of emoji, in the Bible, in the files and in the sheets beside the text. An icon you chose yourself stays as it is.
- **Lengths in the tree**: beside every scene, chapter and part of the Manuscript is its length. Turn them off from More › Lengths in the tree.
- **Lighter bar above the text**: Scene, Chapter and Novel, Focus, Full screen, the text size and More stay, with their names beside the icons. Typewriter, the highlighted line and the underlining of the Bible's names have moved into the More menu.
- **Chapter opening as in a book**: in the Manuscript, above the first paragraph of a chapter or a part, the number stands small and spaced (CHAPTER 1) with the title below it, larger. A click on the title renames it as before.
- **Cards style**: in Settings › Appearance choose between the plain style, with flat panels as so far, and the cards style, where the page, the toolbar and the sections of the properties panel stand on separate sheets with round corners.
- **Settings from the start screen**: the Settings button, beside the example and the help, opens Dante's settings (appearance, text, writing, shortcuts, updates) with no novel open.
- **Phone, settings as a list**: as in the phone's own settings, the list of sections comes first; tapping one opens it full screen, with ‹ Settings to go back to the list.
- **New project on the phone and in the browser**: in Safari, Firefox, on the phone and the tablet the start screen offers New project; the novel stays in the browser and you can sync it with Google Drive. An imported book now stays too, instead of vanishing when the page closes.
- **Phone, fields within the screen**: drop-down lists, shortcuts and the other long rows of the settings no longer run off the screen.
- **Phone, bar at the bottom**: Search, Manuscript, Bible, Notes and Tables stay; Statistics, Export, Help, Google Drive, Trash, Settings and Close project wait behind ⋯. The counts at the foot keep to one line and the board shows one column at a time, a swipe away from the next.
- **Web version, updates on the phone**: coming back to Dante after a few minutes, it checks for a new version and shows the notice with Update, which saves and reloads once. No more closing and reopening the app.
- **Phone, cards and notes**: the formatting bar shows only with the keyboard open, the title keeps to one line and the Move, Copy and Delete buttons wait behind ⋯.
- **Phone, more room to read**: while reading, the bar at the top and the counts at the foot slip away as the text scrolls down and come back as soon as it scrolls up. The warning of the conflict copies becomes an icon with the number.
- **Phone, sections fit the screen**: the Bible, Statistics, Tables and boards and Export fit the phone's width. The list of views becomes a strip above the view that scrolls sideways, and wide tables scroll sideways on their own.
- **Faster Google Drive**: Dante sends and fetches several files at once and shows how far it got (“120 of 340 files”).
- **Projects on Drive**: on the start screen, on the phone, the tablet and in Safari or Firefox, open a novel synced to Google Drive from another device. Dante keeps it in the browser and syncs it with the cloud.
- **Google Drive (in testing)**: the cloud button syncs the project with the DanteSync folder of your Google Drive. Changes made on two devices are merged; when they touch the same place, Drive's stays in a copy beside it. Dante sees only the files it makes.
- **Phone, reading and writing**: with the keyboard closed the Manuscript shows only the text; the toolbars come out from the ⋯ button at the top. The buttons of the panels are bigger and coloured.
- **Tablets and narrow windows**: below 1080 points of width the text fills the window and the side panels open over the text, one at a time. With touch, buttons and the rows of the tree are at least 44 points high. Nothing changes on a computer.
- **Phone**: below 700 points the sections move to a bar along the bottom. With the keyboard open the text stays above it with the cursor in view, and the formatting bar sits on the keyboard with a button that closes it. The properties panel rises from the bottom. Nothing stays under the notch or the Dynamic Island, and with touch buttons are at least 44 × 44 points.

### Changed

- **Quotes from a phone keyboard**: the curly quotes and apostrophes that iPhone and iPad put in by themselves follow the novel's dialogue and typography rules, as straight ones do.
- **Pages in the repository**: the guide no longer points to the testers' page, the release procedure and the skill for AI agents, which are no longer published. On the Italian site, the installation link leads to the guide's chapter on installing.

### Fixed

- **Full screen on iPad and phone**: without a mouse or Esc there was no way out. Now in full screen a small circle with an **×** sits at the top right, on every device.
- **Web version, starting after an update**: if the site changed while the browser was downloading the new version, Dante could stop starting (“Importing a module script failed”). Now it always takes the page from the site and, if a file is missing at the start, it throws away the copy kept by the browser and starts again by itself; the error screen also has a “Download Dante again and restart” button. The novels are not touched.
- **iPad and narrow windows**: in the settings and the export, Typography no longer runs off the screen; the preview goes under the choices when there is no room beside them, and the drop-down lists no longer grow wider than the page.
- **Phone, bar at the top**: the ⋯ button and the right panel's button sit on the right edge, no longer beside the section's name.

## 1.2.1 · November 12, 2026

### New

- **Move to… and Copy to…**: right-click a scene, chapter, note or folder (Story Bible cards too) to move or copy it to another section or to a precise place in the manuscript, chosen from a window with the tree and a search box, without dragging.
- **Updated skill for AI agents**: the skill in `skills/dante` now also covers gamebooks, views, properties for all scenes, the trash, blank lines, callouts and every setting of the novel, and its script counts words and characters with spaces as Dante does.
- **Gamebooks in English**: in an English gamebook Dante reads the game state from sentences such as “Note the keyword…” and “If you have…”, finds numbers written by hand such as “turn to 12”, gives the boxes properties with English names (traits, keywords, encounters), calls the graph note “Gamebook graph” and leaves the words before references alone (articles are corrected only in Italian books).
- **Callouts**: `> [!note]`, `> [!warning]` and similar blocks show their name in a coloured pill; lists and tables inside them show as in the rest of the text.
- **Gamebooks**: a project can become a gamebook (Settings > Gamebook). The tree shows the paragraphs in order of number, with warnings, lengths and where each comes from and leads; references read as numbers and boxes as coloured frames; the Paragraph panel sums up each paragraph and changes its number, type and ending, updating the references; rules and other pages without a number (Page button at the top of the tree) sit before or after the paragraphs. Writing is quick: `[[` finds or creates a paragraph (the two entries that create one come first in the list) and writes the reference with the right Italian article, Cmd/Ctrl+Enter opens the new paragraph window (free, fixed or relative number, reference in the text or hidden), the Paragraph button on the bar opens the same window, the Box button inserts the book's boxes and writes their value in the properties. The export puts the paragraphs in order under their number and the boxes in coloured frames, and warns about broken references. The Reorder button numbers the paragraphs in sequence in reading order; the Paragraph button in the tree creates a paragraph without a reference. The Shuffle button gives new random numbers with a preview, keeping fixed paragraphs and moving relative ones with their anchor, updates references and articles and can be undone, even just for the numbers; the Graph button writes a note with the map of the book, to look at full screen as well. The Gamebook section has the table of the paragraphs, to sort and filter, the checks of the whole book (orphans, dead ends, broken references and game state: values asked for with a question mark that the reader cannot have yet) and the register of traits, keywords and encounters with likely duplicates; the status bar tells how many problems there are. In the export the Gamebook section takes the place of parts, chapters and scenes: paragraph heading, what parts paragraphs, boxes in colour, grey or plain, and clickable references in Word, PDF and EPUB. The paragraphs' text can be set: justified or left, indent, space between paragraphs, size of the text in boxes, number in bold or italics and in a font of its own.
- **Interface size**: in Settings > Dante on this computer > Appearance you can enlarge the whole Dante window, from 80% to 200%: menus, panels, buttons and their text, not just the text in the editor.
- **Gamebooks**: out of beta. Numbered sections, choices and references, with checks, graph, shuffle and export: guide, chapter 18.
- **Shortcuts you can change**: in **Settings → Shortcuts** you can change the keys of the writing commands (split into a scene and a chapter, bold, italic and the rest of the formatting, comment). Dante warns if the combination is already used, and the tooltips of the buttons show the keys chosen.
- **Characters with spaces in tables, export and import**: tables and boards have a **Characters** field beside **Words**, and a new project's Scenes table starts with the unit the project measures in. The manuscript's title page and the summary after an export use the same unit. The import preview shows words and characters.
- **Mac menu in the language of the interface**: the items of the menu bar (Check for Updates…, Edit, Window, Dante Help and the others) follow the language chosen in Dante.
- **Full guide in English**: with the interface in English, Help opens the full guide in English, chapter by chapter like the Italian one.
- **Footnotes**: the **x¹** button of the formatting bar inserts a note right where you write it (`^[text]`). In the export it goes at the foot of the page in Word and in the PDF, at the end of the chapter in the EPUB. The notes of an imported Word file stay notes.
- **The novel's names no longer underlined by the spelling checker**: the names and aliases of the Story Bible's cards are no longer marked as mistakes. Other words of the novel are added in Settings > Writing > Words of this novel, and hold on every computer.
- **Snapshot of the whole manuscript**: in Settings > Upkeep you can set a milestone with a name, such as "First draft", for all the scenes together, and later take the whole manuscript back to it.
- **Lists to pick from instead of writing with commas**: folders, filter values and groups of a view, suggested properties of a type and allowed values of a property are added one at a time, choosing among those Dante already knows or writing new ones.
- **Adjustable style thresholds and reading speed**: in Settings > Measures and goals you choose above how many words a sentence is long, within how many words a word is repeated and how many words a minute the reader reads.
- **Import from OpenDocument, RTF, Markdown and text**: on the start screen a single button, **Import from another format…**, lets you choose between a document (Word, LibreOffice's OpenDocument, RTF, Markdown, text) and a Scrivener project. **Import** in the manuscript accepts these formats too.
- **A "?" that leads to the guide**: in the export typography, in a view's settings and in the Gamebook section a small "?" opens the guide at the right chapter.
- **New views from a template**: when you create a view you choose what to start from (board by status, table of the characters, timeline, cards of the chapters) and find it already set up.
- **List of commands from the keyboard**: in the search (⌘⇧F) type `>` and part of a name, for example `> statistics`: Enter goes to the section, shows or hides bars and panels, opens the help or the trash, with no mouse.
- **A look for each novel**: in Settings > Look of this novel you can give a novel its own theme, accent colour, font and text layout. The choices stay on this computer and not in the project: those who write with you keep their own look.
- **Undo for moves, splits and merges**: after moving, splitting or merging scenes and chapters, **Undo** appears at the bottom of the tree (also Cmd+Z / Ctrl+Z with the tree active) and puts everything back as it was, links included.
- **Going back to a backup from Dante**: Settings > Backups lists the backups; **Open this backup** takes it out into a new folder beside the novel and opens it, without touching the novel as it is now.
- **One property for several scenes**: choose several scenes in the tree (Cmd/Ctrl+click), then right click > **Set a property on the scenes…** to give all of them the same value, for example the status.
- **Table of contents in Word and PDF**: in Export the box **Table of contents** adds the contents of parts and chapters with the page numbers, after title page, dedication and epigraph.
- **Saved export profiles**: the choices of Export are saved under a name ("For the publisher", "For print") and taken up again from a list, without setting them every time.

### Changed

- **Mermaid diagrams**: ```` ```mermaid ```` blocks in notes and scenes show as drawings, with a button to see them full screen.
- **Backups**: the guide has a figure of the page, and the note at the top of the page points to **Open this backup**.
- **Goals and typography in Settings**: the length of the novel, the deadline, the daily share and the writing days can also be set in **Settings → Measures and goals**; the new **Typography** page has the dialogue style and the corrections, with the first dialogue of the novel as a preview. Statistics and Export stay as they were.
- **Export**: more space between the note on the font and the fields after it.
- **English guide**: the figures of the English guide now show the program in English; those of the Italian guide are updated to the new export.
- **Margins of the page and headings without empty lines**: in Page and cover you choose the four margins in centimetres. In the Word file the heading of parts and chapters and the front pages (title page, dedication, epigraph, contents) are no longer preceded by an empty line: for headings the distance from the top of the page is a space of the heading, which you can adjust or set to zero.
- **Free line spacing and look of the headings in the export**: line spacing is any number between 0.8 and 3; for the headings of parts, chapters and scenes you choose font, size, alignment, bold, italic, capitals, space before and after and line spacing, with the preview on the right. In the PDF the space around headings now matches that of the Word file.
- **Typography tried on your own text**: the preview of the Typography page shows the first dialogue of the novel, as it is written and as it comes out in the book.
- **Export in pages with a preview**: the export choices are divided into pages (Format, Page and cover, Parts chapters and scenes, Typography, Front and back matter) listed on the left, as in Settings; on the right a preview shows the sheet, the headings, the separators and the order of the pages as you change the choices. The Export button always stays at the bottom.
- **Spelling checker on from the start on the Mac**: at the first opening Dante turns on the check of spelling while typing; whoever turns it off from the Edit menu finds it off.
- **Clearer start screen**: three choices (new project, open folder, import), each with a line that says what it does; the sample project and the guide are below.
- **Title of gamebook pages**: the Page button asks for the title at once, as for paragraphs.
- **Guide reordered by task**: the chapters now follow what you do (starting, writing, organising, revising, publishing, safety and updates) and no longer the order in which features arrived; the "chapter N" references are updated. The chapters on the browser, help, look and gamebooks now have pictures.
- **The same icons on every computer**: folders, files, warnings, gamebook padlocks and the comment bubble are now line drawings like the other icons, in place of emoji that changed between Mac and Windows. Emoji stay for Bible types and boxes, where you choose them.
- **Finishing touches**: the Synopsis field looks like the other fields, board column names start with a capital and, if you asked the system to reduce motion, Dante turns its animations off.
- **Large projects respond sooner**: after a change made from outside, a move or a saved setting, the app reads again only the files that changed instead of every note.
- **Settings rearranged**: instead of the two tabs there is a list of pages on the left, divided between "This novel" and "Dante on this computer", with a box to search for a setting. Themes are chosen from small drawings of the window, and structure, tree colours, page and editor text have a preview beside them.
- **Tidier guide**: the chapter on gamebooks is divided into groups (setting up, reading, writing, numbering, checking, exporting) and the details for those who develop Dante have left the guide.
- **More compact bars above the text**: in the Manuscript the command bars take fewer rows. In a narrow window the buttons show only their icon (the name stays in the tooltip), "Split into scene" and "Split into chapter" become icons and the text size moves into the **More** menu.
- **Windows that answer the keyboard at once**: Trash, Move to…, conflicts, snapshot comparison, import and the gamebook windows take the keyboard as soon as they open: Esc closes them without a click first, Tab stays inside the window and closing takes you back where you were.
- **Names in the bar of the sections**: in a wide window the bar on the left starts with the names beside the icons; **Hide names**, at the bottom, takes it back to the icons alone.
- **Clearer words**: "tree", "card", "link" and "Resolved" are used the same way everywhere; in Italian, "Citazioni" in Statistics becomes "Menzioni" and the type "Plotline" of new projects is called "Trama".
- **Fewer repeated numbers**: with a single scene on screen the Properties panel and the status bar do not write the same number twice, and "Today" stays only in the status bar when it is visible.
- **Boards**: the columns share the space when they are few, and **Delete this view** is inside the settings of the view instead of always in sight.
- **Scene and chapter goals converted**: when you switch between words and characters, Dante also lists the goals of single scenes and chapters with the value they would have and converts them all with one click.
- **The name, asked at once**: those who open a project without having written their name yet are asked for it once, at the first opening, so that comments, revisions and the day's count start at once.

### Fixed

- **Moving several times from the keyboard**: in the manuscript tree Ctrl+Alt+arrow (Cmd+Option+arrow on a Mac) moves the scene one place at each press, without clicking on it every time.
- **Callouts in the export**: blocks that start with `> [!note] Title` become a coloured frame with the title in bold in Word, PDF and EPUB; before, they came out as quotes starting with “!note”. In exported Markdown they stay callouts.
- **Right-click menu**: on the last items of a panel the menu opens higher up and stays fully visible.
- **Tooltips**: the hints that appear over an item now open above it, so the pointer does not cover them.
- **Date in templates**: `{{date}}` in a template gives the day where you are, also right after midnight.
- **The same number everywhere**: with revisions pending, the Properties panel, the tables and the writing log also counted the deleted text and the revision marks. They now count as the Statistics do: added text counts, deleted text does not.
- **Interrupted moves**: if Dante closed while it was reordering scenes or chapters, some files kept a temporary name and no longer showed in the tree. Dante now puts the files back or finishes the move when the project is opened again, and says so in a notice.
- **Guide**: the chapter on installing, the name of the setting "A single Enter starts a new paragraph" and the names of the Mac menu items are corrected.

## 1.2.0-beta.3 · November 10, 2026

### Fixed

- **Moving several times from the keyboard**: in the manuscript tree Ctrl+Alt+arrow (Cmd+Option+arrow on a Mac) moves the scene one place at each press, without clicking on it every time.

## 1.2.0-beta.2 · November 10, 2026

### New

- **Move to… and Copy to…**: right-click a scene, chapter, note or folder (Story Bible cards too) to move or copy it to another section or to a precise place in the manuscript, chosen from a window with the tree and a search box, without dragging.
- **Updated skill for AI agents**: the skill in `skills/dante` now also covers gamebooks, views, properties for all scenes, the trash, blank lines, callouts and every setting of the novel, and its script counts words and characters with spaces as Dante does.
- **Gamebooks in English**: in an English gamebook Dante reads the game state from sentences such as “Note the keyword…” and “If you have…”, finds numbers written by hand such as “turn to 12”, gives the boxes properties with English names (traits, keywords, encounters), calls the graph note “Gamebook graph” and leaves the words before references alone (articles are corrected only in Italian books).

### Fixed

- **Callouts in the export**: blocks that start with `> [!note] Title` become a coloured frame with the title in bold in Word, PDF and EPUB; before, they came out as quotes starting with “!note”. In exported Markdown they stay callouts.

## 1.2.0-beta.1 · November 9, 2026

### New

- **Callouts**: `> [!note]`, `> [!warning]` and similar blocks show their name in a coloured pill; lists and tables inside them show as in the rest of the text.
- **Gamebooks**: a project can become a gamebook (Settings > Gamebook). The tree shows the paragraphs in order of number, with warnings, lengths and where each comes from and leads; references read as numbers and boxes as coloured frames; the Paragraph panel sums up each paragraph and changes its number, type and ending, updating the references; rules and other pages without a number (Page button at the top of the tree) sit before or after the paragraphs. Writing is quick: `[[` finds or creates a paragraph (the two entries that create one come first in the list) and writes the reference with the right Italian article, Cmd/Ctrl+Enter opens the new paragraph window (free, fixed or relative number, reference in the text or hidden), the Paragraph button on the bar opens the same window, the Box button inserts the book's boxes and writes their value in the properties. The export puts the paragraphs in order under their number and the boxes in coloured frames, and warns about broken references. The Reorder button numbers the paragraphs in sequence in reading order; the Paragraph button in the tree creates a paragraph without a reference. The Shuffle button gives new random numbers with a preview, keeping fixed paragraphs and moving relative ones with their anchor, updates references and articles and can be undone, even just for the numbers; the Graph button writes a note with the map of the book, to look at full screen as well. The Gamebook section has the table of the paragraphs, to sort and filter, the checks of the whole book (orphans, dead ends, broken references and game state: values asked for with a question mark that the reader cannot have yet) and the register of traits, keywords and encounters with likely duplicates; the status bar tells how many problems there are. In the export the Gamebook section takes the place of parts, chapters and scenes: paragraph heading, what parts paragraphs, boxes in colour, grey or plain, and clickable references in Word, PDF and EPUB. The paragraphs' text can be set: justified or left, indent, space between paragraphs, size of the text in boxes, number in bold or italics and in a font of its own.
- **Interface size**: in Settings > Dante on this computer > Appearance you can enlarge the whole Dante window, from 80% to 200%: menus, panels, buttons and their text, not just the text in the editor.

### Changed

- **Mermaid diagrams**: ```` ```mermaid ```` blocks in notes and scenes show as drawings, with a button to see them full screen.

### Fixed

- **Right-click menu**: on the last items of a panel the menu opens higher up and stays fully visible.
- **Tooltips**: the hints that appear over an item now open above it, so the pointer does not cover them.

## 1.1.4 · October 28, 2026

### Fixed

- **Picture on Story Bible cards**: a picture added to an entry now shows on its card right away, without reopening the Story Bible.

## 1.1.3 · October 28, 2026

### New

- **Column width in views**: in tables drag the right edge of a heading to change the column's width; in a grouped timeline do the same on a column's title. Double-click the edge to go back to automatic widths. The widths are saved with the view.

### Fixed

- **Timeline too wide**: in 1.1.2 the columns of a grouped timeline grew as wide as their longest text; now they fit the window as before.

## 1.1.2 · October 28, 2026

### Fixed

- **Fixed header in Tables and boards**: while a view scrolls, its name, buttons and settings stay at the top, and so do the column names of the table and of the board.

## 1.1.1 · October 28, 2026

### Fixed

- **End of a paragraph with hidden blank lines**: the End key (Cmd+→ on Mac) and a click after the end of a paragraph put the cursor at the end of the paragraph, no longer in the invisible blank line or at the start of the next paragraph.

## 1.1.0 · October 28, 2026

### New

- **How Story Bible pictures look**: on the Story Bible board, **Look** next to Pictures chooses whether the picture sits across the top of the card or beside the title, cropped or whole, which part to keep (the top, for portraits) and how big it is.
- **Cover and subtitle when creating**: when creating a new novel you can write the subtitle and pick a picture of your own for the cover, without going through Settings.
- **Rename a property everywhere**: in the Properties panel, opening a property's definition, **Rename** changes its name in every scene and note, in the views and in the settings.
- **Properties for every scene**: when creating a property, choose whether it is for the open scene only or for every scene of the novel; in the other scenes it shows up ready to fill in.
- **Dot colours**: when a property colours the dots of the tree (for example the point of view), its definition shows the colour of each value and lets you change it.
- **Story Bible mentions**: names and aliases of Story Bible entries written in the text get a dotted underline. Right-click shows the entry and lets you open it or turn the name into a link. The **Names** button in the toolbar turns them on and off; the Links panel lists them separately.
- **History of comments and revisions**: in the Comments tab, **History** shows who accepted, rejected or closed what and when, with the text before and after, for the scene or the whole novel, filtered by person and dates.
- **Question about blank lines**: when you leave more empty lines between two paragraphs than usual, Dante asks whether you want a real blank line, one that shows in the book too. Turn it off with **Don't ask again** or in Settings > Appearance.
- **Pictures on Story Bible cards**: on the Story Bible board the cards show their first picture; the **Pictures** box hides them.
- **Scene separator over several lines**: in export, between scenes, there is also **Two blank lines**, and in your own separator each `\n` starts a new line: `\n* * *\n` puts three asterisks between two blank lines.
- **Cmd+W closes the project**: when the cursor is not in a side pane, Cmd+W (Ctrl+W on Windows and Linux) closes the project and goes back to the start screen; with the cursor in a pane it closes the pane, as before. In the web version use Alt+Cmd+W, since Cmd+W closes the browser tab.

### Changed

- **A single Enter for a new paragraph**: Enter starts a new paragraph and the empty line that separates paragraphs in the file is no longer shown: only the space between paragraphs remains, the arrows skip it and Backspace at the start of a paragraph joins it to the one before. Enter twice in a row leaves a blank line that shows in the book too (¶); Shift+Enter starts a new line in the same paragraph. It can be turned off in Settings > Appearance.
- **Names button**: it has a new icon, a person above a dotted line, that no longer looks like the others; the menu of a recognised name reminds you that the button turns the names off.
- **Tidier Properties panel**: the panel is split into sections that fold and unfold with a click; **+ New** under the heading opens the form to add a property, and the more visible symbol before a name opens its definition.
- **Add buttons on one row**: Scene, Chapter, Part and Import always fit on a single row.

### Fixed

- **Card previews**: a picture at the start of the text no longer shows as "!" followed by the file name.
- **Attachments shown at once**: the first image added to a novel creates the Attachments folder inside Research, and now the folder shows at once in the Notes section, without reopening the project.
- **Readable update notice**: in the notice of a new version the text and the news take the whole width, with the three buttons below; before, they were squeezed into a narrow column.

## 1.1.0-beta.3 · October 28, 2026

### Changed

- **A single Enter for a new paragraph**: Enter starts a new paragraph and the empty line that separates paragraphs in the file is no longer shown: only the space between paragraphs remains, the arrows skip it and Backspace at the start of a paragraph joins it to the one before. Enter twice in a row leaves a blank line that shows in the book too (¶); Shift+Enter starts a new line in the same paragraph. It can be turned off in Settings > Appearance.

## 1.1.0-beta.2 · October 28, 2026

### New

- **How Story Bible pictures look**: on the Story Bible board, **Look** next to Pictures chooses whether the picture sits across the top of the card or beside the title, cropped or whole, which part to keep (the top, for portraits) and how big it is.

### Changed

- **Names button**: it has a new icon, a person above a dotted line, that no longer looks like the others; the menu of a recognised name reminds you that the button turns the names off.

## 1.1.0-beta.1 · October 28, 2026

### New

- **Cover and subtitle when creating**: when creating a new novel you can write the subtitle and pick a picture of your own for the cover, without going through Settings.
- **Rename a property everywhere**: in the Properties panel, opening a property's definition, **Rename** changes its name in every scene and note, in the views and in the settings.
- **Properties for every scene**: when creating a property, choose whether it is for the open scene only or for every scene of the novel; in the other scenes it shows up ready to fill in.
- **Dot colours**: when a property colours the dots of the tree (for example the point of view), its definition shows the colour of each value and lets you change it.
- **Story Bible mentions**: names and aliases of Story Bible entries written in the text get a dotted underline. Right-click shows the entry and lets you open it or turn the name into a link. The **Names** button in the toolbar turns them on and off; the Links panel lists them separately.
- **History of comments and revisions**: in the Comments tab, **History** shows who accepted, rejected or closed what and when, with the text before and after, for the scene or the whole novel, filtered by person and dates.
- **Question about blank lines**: when you leave more empty lines between two paragraphs than usual, Dante asks whether you want a real blank line, one that shows in the book too. Turn it off with **Don't ask again** or in Settings > Appearance.
- **Pictures on Story Bible cards**: on the Story Bible board the cards show their first picture; the **Pictures** box hides them.
- **Scene separator over several lines**: in export, between scenes, there is also **Two blank lines**, and in your own separator each `\n` starts a new line: `\n* * *\n` puts three asterisks between two blank lines.

### Changed

- **Tidier Properties panel**: the panel is split into sections that fold and unfold with a click; **+ New** under the heading opens the form to add a property, and the more visible symbol before a name opens its definition.
- **Add buttons on one row**: Scene, Chapter, Part and Import always fit on a single row.

### Fixed

- **Card previews**: a picture at the start of the text no longer shows as "!" followed by the file name.

## 1.0.0 · October 27, 2026

### New

- **Dante 1.0 and two update channels**: Dante moves to version numbers 1.0, 1.1, 1.2... In Settings > Dante on this computer > Updates choose the channel: **Stable** (the default) gets only the official versions, **Beta** gets the new features first, in versions still being tried. Whoever installs a beta stays on the Beta channel until they change it.
- **Skip this version**: the update notice also has **Skip this version**, which the automatic checks no longer offer (Check for updates still shows it). **Later** is now called **Remind me later**.
- **Scrivener: research and characters too**: importing from Scrivener now brings the other folders as well as the novel. For each folder you choose whether it goes into the Story Bible (characters, places…) or among the notes, in Research or the Laboratory; Dante suggests the likely choice. Texts become notes with their synopsis, PDFs and pictures are copied.

## 0.1.49 · October 27, 2026

- **Dante's website and a new address for the web version**: Dante has a website, https://dante.lucadj.eu, with screenshots, downloads for every system and, soon, video tutorials. The web version moves to https://dante.lucadj.eu/app/ (the latest official version) and https://dante.lucadj.eu/beta/ (the latest trial one). If you used the old address, open the new one, install Dante from the browser again if you had installed it, and reopen your novels' folders: the texts do not change, the recent list and the settings do.

## 0.1.46 · October 26, 2026

- **Cover with a picture of yours**: in Settings > Cover you can use a photo or drawing of yours instead of the shapes, choose whether to show title, subtitle and authors, and change the colour of the text and of its outline. The cover is shown among recent projects and at the start of Word, PDF and EPUB.
- **Tree dots**: hovering over the dot beside a scene shows its stage, for example "Stage: draft". In Settings > Scene tree the dots can be coloured by another property, such as the point of view.
- **Statistics to the right spot**: a click on a repetition or a long sentence opens the scene at that point and selects the passage.
- **Shortcuts for Windows and Linux**: the guide and the first steps give every shortcut for both Mac and Windows and Linux (for example Cmd+F / Ctrl+F). On Windows and Linux the button tips now read Ctrl+click and Ctrl+Enter correctly.
- **Clearer Scrivener import**: when the chosen `.scriv` is an empty file or not a Scrivener project, Dante says so and explains what to choose, instead of a technical error such as "Not a directory". A `.scriv` packed into a single file is imported like a zip.
- **New project says what is missing**: pressing Create or Import before choosing where to save the project now tells you so instead of leaving the button grey; errors show beside the button, which reads "Importing…" while it works.
- **Scrivener without odd marks**: the marks of Scrivener's styles, such as `<$Scr_Ps::0>`, no longer show at the start of imported scenes.
- **Dialogue as typed in new projects**: a new novel exports dialogue with the marks it is written with, even if you chose guillemets for another novel. The other choices of your last export are still the starting point.

## 0.1.45 · October 26, 2026

- **Find in the scene**: Cmd+F opens a bar to find a word in the open scene or note, with Enter to go to the next one.
- **Find and replace in the whole novel**: Alt+Cmd+F, or the **Replace** tab of the search, changes a word in every note, for example a character's name. You see every occurrence first, choose which to change, and can undo. Properties, links, images and comments are left alone, and each scene is saved in a snapshot before the change.
- **Trash**: the icon at the bottom of the left bar shows what you deleted, puts it back where it was or deletes it for good.
- **Backups**: when you close a project Dante saves a zip copy of it in Documents/Dante backup, outside the novel's folder, and keeps the 10 most recent. Folder and number can be changed in Settings; in the browser a button downloads the zip.
- **Window remembered**: Dante reopens with the size and position it had.
- **Fix**: word goals saved in Statistics no longer erase those a co-author changed meanwhile.
- **Help inside Dante**: the question mark icon in the left bar opens the first steps, the full guide and what's new, readable without a connection. On the Mac there is also the Help menu (Cmd+?).
- **New projects ready to use**: every new novel already has the scene status (idea, draft, revised, done), the point of view, and a board and a table of the scenes. The first empty scene explains in three lines how to start.
- **Simpler settings**: two tabs, This novel and Dante on this computer, and no Save button: every change saves itself. The novel's language is picked from a menu.
- **Tidier manuscript bar**: it fits on one row; formatting bar, scene cards, revisions and Markdown text are in the More menu.
- **Notes section**: Research and Laboratory are now one section, with the two folders one below the other. Views is now called Tables and boards.
- **Clearer errors**: when something fails Dante explains it in a plain sentence; the technical message is behind Details.
- **Fix**: on an Italian keyboard Cmd+Shift+7 inserted a comment instead of starting a numbered list; now Cmd+Shift+7, 8, 9 and . do what they should.
- **Stage and goals in the tree**: beside each scene a coloured dot shows its stage (idea, draft, revised, done). A scene or chapter can have a word goal, in the Properties panel: the tree shows a small bar that turns green when you reach it.
- **Status bar**: under the text the words of the scene, of the selection, of the chapter and of today, always in sight. It can be hidden from the More menu.
- **Writing sessions**: from the status bar, a timer of 10 to 90 minutes with a number of words to reach, if you like. At the end Dante tells you how many words you wrote.
- **Template of new scenes**: in Settings choose the properties and the text every new scene starts with, for example the stage «idea» and a few questions.
- **Style in the statistics**: average sentence length, long sentences, adverbs, share of dialogue and words repeated close together, with examples that open the scene.
- **Import from Scrivener**: from the start screen, a Scrivener project becomes a Dante project with chapters, scenes and synopses, after the same preview as Word.
- **Measure in characters**: in Statistics > Goals choose whether to count words or characters with spaces. The choice applies to goals, status bar, tree, panel, writing sessions and chart, and goals already set are converted. New Italian projects start with characters.
- **Themes and accent colour**: besides light and dark there are Sepia and Night, and you can choose the colour of buttons and links. The system theme now changes along with the computer.
- **Text like a book**: in Settings > Dante on this computer choose line spacing, space between paragraphs, first-line indent, justified text and any installed font, with a sample below.
- **Spelling checker**: it can be turned off, and it is told the novel's language.

## 0.1.44 · October 21, 2026

- **Fix**: version 0.1.43 (and 0.1.42) opened with a blank window after updating. If you installed it, download the new version by hand once: the broken one cannot update itself.

## 0.1.43 · October 21, 2026

- **Blank lines between paragraphs**: the **¶** button on the formatting bar, or Alt+Enter, leaves a blank line after the paragraph without starting a new scene. The editor shows it as a faint **¶**; in Word, PDF, EPUB and Obsidian it is an empty line. In the file it is a paragraph holding only `&nbsp;`. When importing from Word you can keep empty lines as they are, or keep a single one by clicking it in the preview and marking it as text. An empty line that would leave a scene of one or two paragraphs stays a blank line instead of starting a scene.

## 0.1.42 · October 21, 2026

- **Dante in the browser**: Dante can also be used from Chrome, Edge or Brave, with nothing to install, at https://lucadj77.github.io/dante/. It works on the files of the novel's folder, works offline after the first visit and never sends your writing online. No PDF yet, and a few other limits described in chapter 21 of the guide.
- **Importing from Word with a preview**: before importing you see the document next to the result and can say line by line what it is (part, chapter or scene title, scene break, text, leave out), for all similar lines at once too. Sections divided only by a number on its own line ("1", "2", "3"…) become chapters instead of scenes holding just the number. With the **Import** button in the manuscript you can add a Word file to a project already under way, such as a novel split into several files.
- **Visible update check**: at start Dante says for a few seconds that it is up to date, or that it could not check, instead of staying silent. If it stays open it checks again every six hours, and on the Mac there is **Dante > Check for Updates…**.
- **Dialogue in exports**: lines of dialogue typed with dashes or hyphens at the start of the paragraph take the marks of the chosen style (— Come in — she said becomes “Come in” she said). New projects leave dialogue as typed until you pick a style in Export > Typography.
- **Skill for AI agents**: an instruction file in English, in the repository's `skills/dante` folder, teaches an AI assistant how to read and change a Dante project without breaking it (scene order, folder notes, links, comments and revisions).

## 0.1.38 · October 20, 2026

- **Safer saving**: closing the window or quitting with Cmd+Q right after typing saves the last words before quitting. If a file cannot be written, Dante says so and tries again instead of losing the text.
- **Fixes**: smart quotes no longer double in revision mode nor break centred paragraphs; splitting a scene no longer leaves the whole text in the first one; merging scenes right after typing no longer loses the last words; Dropbox or Drive conflict copies follow a renamed or trashed scene; a folder called "export" inside Research or the Story Bible no longer disappears; links written as `<https://…>` stay in the export; the EPUB stylesheet saves itself; Esc while renaming a Codex note really cancels.

## 0.1.37 · October 20, 2026

- **Importing from Word**: chapters written as a centred number with the title below become chapters with their title. Empty lines inside a paragraph no longer show code such as `<span style=…>`, and when scenes are separated by `***` empty lines no longer split them.

## 0.1.36 · October 20, 2026

- **macOS 10.15 Catalina**: Dante uses the engine of the updated Safari instead of the Safari 13 one that Catalina gives to apps, with which the window did not open. It is still being tried: if Dante does not start, the start-up report tells what is missing.

## 0.1.35 · October 20, 2026

- **Importing from Word on macOS Catalina**: importing a .docx file now works with Safari 15 too; before, it failed with an error.
- **Report for a problem**: if Dante cannot start, it shows a report to copy instead of an empty window; the same report can be copied from Settings > Report a problem.

## 0.1.34 · October 18, 2026

- **macOS 10.15 Catalina**: Dante now opens on Intel Macs with Catalina, as long as Safari is updated to version 15.6. Before, the window stayed blank. Nothing changes on newer systems.

## 0.1.32 · October 17, 2026

- **Lists**: the text of bulleted, numbered and checkbox list items now hangs after the bullet, number or box, and wrapped lines line up under the text. Nested items go in by one level. Word, PDF and EPUB exports have the same indent; the Markdown export writes Markdown lists.
- **What's new**: with each version, the update notice lists what changes (this page, in English or Italian depending on Dante's language).
