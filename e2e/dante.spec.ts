import { expect, test, type Page } from "@playwright/test";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

// What a writer does first with Dante, on the web version and the Italian sample project:
// open it, write, add a scene, export to Word, look at the board. The sample lives in memory, so every test
// starts from the same project.

async function openSample(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("dante.app-settings", JSON.stringify({ language: "it", userName: "Prova" }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Prova il progetto di esempio" }).click();
  await expect(page.getByRole("tree")).toBeVisible();
}

/** The number in the status bar for the scene with the cursor. */
async function sceneCount(page: Page): Promise<number> {
  const text = await page.locator(".status-bar .item").first().innerText();
  return Number(text.replace(/\D/g, ""));
}

test("opens the sample project on its first scene", async ({ page }) => {
  await openSample(page);
  await expect(page.getByText("I promessi sposi").first()).toBeVisible();
  expect(await page.getByRole("tree").getByRole("treeitem").count()).toBeGreaterThan(5);
  // The manuscript opens on the anonymous author's introduction.
  await expect(page.locator(".cm-content").first()).toContainText("L’historia si può veramente deffinire");
});

test("writes in a scene and counts what was written", async ({ page }) => {
  await openSample(page);
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await expect(page.locator(".status-bar")).toContainText("caratteri");
  const before = await sceneCount(page);
  await page.keyboard.type("Una frase nuova. ");
  await expect(editor).toContainText("Una frase nuova.");
  await expect.poll(() => sceneCount(page)).toBeGreaterThan(before);
  // The text is saved: it is still there after going to another section and back.
  await page.locator('nav button[data-section="stats"]').click();
  await expect(page.getByRole("heading", { name: "Obiettivi" })).toBeVisible();
  await expect(page.getByText(/Oggi hai scritto \d+ caratteri/)).toBeVisible();
  await page.locator('nav button[data-section="manuscript"]').click();
  await expect(page.locator(".cm-content").filter({ hasText: "Una frase nuova." })).toHaveCount(1);
});

test("adds a new scene from the tree", async ({ page }) => {
  await openSample(page);
  const items = page.getByRole("tree").getByRole("treeitem");
  const count = await items.count();
  await page.getByRole("button", { name: "Nuova scena", exact: true }).first().click();
  await expect(items).toHaveCount(count + 1);
  // A new scene starts from the template, empty, with a hint on how to begin.
  await expect(page.locator(".cm-content:focus")).toBeVisible();
  await page.keyboard.type("Prima riga della scena nuova.");
  await expect(page.locator(".cm-content").filter({ hasText: "Prima riga della scena nuova." })).toHaveCount(1);
});

test("exports the novel to Word", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="export"]').click();
  await page.getByRole("radio", { name: /Word/ }).check();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta DOCX" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.docx$/);
  const bytes = new Uint8Array(await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks)));
  const zip = unzipSync(bytes);
  const xml = strFromU8(zip["word/document.xml"]);
  expect(xml).toContain("Quel ramo del lago di Como");
  expect(xml).toContain("Capitolo");
});

test("brings back a Word file corrected by someone else as revisions in its scene", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="export"]').click();
  await page.getByRole("radio", { name: /Word/ }).check();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta DOCX" }).click();
  const file = await download;
  const zip = unzipSync(new Uint8Array(await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks))));
  // The editor changes two words, without tracking the change.
  const xml = strFromU8(zip["word/document.xml"]);
  expect(xml).toContain("Quel ramo del lago di Como");
  zip["word/document.xml"] = strToU8(xml.replace("Quel ramo del lago di Como", "Quel braccio del lago di Como"));
  const sent = Buffer.from(zipSync(zip));

  await page.getByRole("button", { name: "Riporta un file corretto in Word…" }).click();
  const dialog = page.getByRole("dialog", { name: "Riportare le correzioni fatte in Word" });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), dialog.getByRole("button", { name: "Scegli il file…" }).click()]);
  await chooser.setFiles({ name: "I promessi sposi corretto.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: sent });
  const result = dialog.getByTestId("corrected-result");
  await expect(result).toContainText("Modifiche: 1 · Commenti: 0");
  await expect(result).not.toContainText("Da fare a mano");
  await expect(dialog).toContainText("Scene da aggiornare: 1");
  // One click is enough also straight from the signature, which is read again on leaving it.
  await dialog.getByLabel("Firma delle modifiche senza nome").fill("Giulia");
  await dialog.getByRole("button", { name: "Scrivi le revisioni nelle scene" }).click();
  // What was done is said where the button was, with the way out beside it.
  const written = dialog.getByRole("status");
  await expect(written).toContainText("Revisioni scritte. Scene aggiornate: 1");
  await expect(dialog.getByRole("button", { name: "Scrivi le revisioni nelle scene" })).toHaveCount(0);
  await written.locator("..").getByRole("button", { name: "Chiudi" }).click();

  // In the scene the change waits as a revision signed by the editor.
  await page.locator('nav button[data-section="manuscript"]').click();
  await page.getByRole("tree").getByRole("treeitem", { name: "La passeggiata" }).click();
  await expect(page.locator(".cm-content").first()).toContainText("braccio");
  await page.getByRole("tab", { name: /Commenti/ }).or(page.getByRole("button", { name: /^Commenti/ })).first().click();
  await expect(page.getByText("Giulia").first()).toBeVisible();
  await expect(page.locator(".cm-content").first()).toContainText("ramo");
});

test("rereads a scene with a lens that marks the dialogue, then the long sentences", async ({ page }) => {
  await openSample(page);
  await page.getByRole("treeitem", { name: "L’incontro" }).click();
  await expect(page.locator(".cm-lens")).toHaveCount(0);
  await page.getByRole("button", { name: "Altro" }).click();
  await page.getByRole("menuitemcheckbox", { name: "I dialoghi" }).click();
  await expect(page.locator(".cm-lens-dialogue").first()).toContainText("Signor");
  // One lens at a time: choosing another takes the first away.
  await page.getByRole("button", { name: "Altro" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Le frasi lunghe" }).click();
  await expect(page.locator(".cm-lens-long").first()).toBeVisible();
  await expect(page.locator(".cm-lens-dialogue")).toHaveCount(0);
  // The label on the bar says a lens is on, and turns it off.
  await page.getByTitle("Una lente di revisione è accesa: clic per spegnerla").click();
  await expect(page.locator(".cm-lens")).toHaveCount(0);
});

test("lists what to look at before handing the novel in, and opens the scene", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="stats"]').click();
  const checks = page.getByTestId("checks");
  await expect(checks.getByRole("heading", { name: "Controlli prima di consegnare" })).toBeVisible();
  await checks.getByText("Commenti e revisioni ancora aperti").click();
  await expect(checks).toContainText("revisioni: 2 · commenti: 1");
  await checks.getByRole("button", { name: "L’incontro" }).click();
  await expect(page.locator(".cm-content").first()).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "L’incontro" })).toHaveAttribute("aria-selected", "true");
});

test("exports the outline of the novel as a document of its own", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="export"]').click();
  await page.getByRole("radio", { name: /Word/ }).check();
  await page.getByLabel("Cosa esportare").selectOption("outline");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta DOCX" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/_Scaletta\.docx$/);
  const zip = unzipSync(new Uint8Array(await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks))));
  const xml = strFromU8(zip["word/document.xml"]);
  expect(xml).toContain("Due bravi fermano don Abbondio");
  expect(xml).not.toContain("Quel ramo del lago di Como");
});

test("reads a scene aloud from the cursor, a sentence at a time, and stops", async ({ page }) => {
  // The system's voice is replaced by one that only notes what it is given to say.
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { said: string[] }).said = said;
    let waiting: SpeechSynthesisUtterance | null = null;
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [],
        speak(u: SpeechSynthesisUtterance) {
          said.push(u.text);
          waiting = u;
        },
        cancel() {
          waiting = null;
        },
        pause() {},
        resume() {},
      },
    });
    (window as unknown as { endSentence: () => void }).endSentence = () => waiting?.onend?.(new Event("end") as SpeechSynthesisEvent);
  });
  await openSample(page);
  await page.getByRole("treeitem", { name: "Perpetua" }).click();
  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.getByRole("button", { name: "Altro" }).click();
  await page.getByRole("menuitem", { name: "Leggi ad alta voce da qui" }).click();
  const mark = page.locator(".cm-reading").first();
  await expect(mark).toBeVisible();
  const first = await page.evaluate(() => (window as unknown as { said: string[] }).said[0]);
  expect(first.length).toBeGreaterThan(10);
  expect(first).not.toMatch(/[*_\[\]{}]/);
  // The end of a sentence brings the next one.
  await page.evaluate(() => (window as unknown as { endSentence: () => void }).endSentence());
  await expect.poll(() => page.evaluate(() => (window as unknown as { said: string[] }).said.length)).toBe(2);
  await page.getByRole("button", { name: "Ferma la lettura" }).click();
  await expect(page.locator(".cm-reading")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ferma la lettura" })).toHaveCount(0);
});

test("shows the scenes on a board, with a card to change them", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="views"]').click();
  await expect(page.getByRole("heading", { name: "Bacheca" })).toBeVisible();
  await page.getByRole("button", { name: "⚙ Impostazioni" }).click();
  await expect(page.getByRole("region", { name: "Impostazioni" })).toBeVisible();
  await page.getByRole("button", { name: "Il nome", exact: true }).click();
  const card = page.getByRole("region", { name: "Il nome" });
  await expect(card.getByRole("button", { name: "Apri la nota" })).toBeVisible();
  await expect(card.getByRole("textbox").first()).toHaveValue(/Renzo intuisce un mistero/);
});

test("changes theme and page layout from the settings", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="appearance"]').click();
  await page.getByRole("radio", { name: "Seppia" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "sepia");
  await page.locator('[data-settings="text"]').click();
  await page.getByRole("combobox", { name: /^Rientro/ }).selectOption("1.5");
  await page.getByLabel("Testo giustificato, come in un libro").check();
  await page.locator('nav button[data-section="manuscript"]').click();
  await page.getByRole("treeitem", { name: "La passeggiata" }).getByRole("button").first().click();
  const line = page.locator(".cm-line.md-para").first();
  await expect(line).toHaveCSS("text-indent", "27px");
  await expect(line).toHaveCSS("text-align", "justify");
  // The empty lines between paragraphs are not shown: the paragraph after one has the space above it.
  expect(await page.locator(".cm-line.md-after-gap").count()).toBeGreaterThan(0);
  expect(await page.locator(".cm-line.md-gap").count()).toBe(0);
});

test("finds a settings page by a word, and gives the novel a look of its own", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  // The search leaves only the pages that hold the word, and shows the first.
  await page.getByRole("searchbox", { name: "Cerca nelle impostazioni" }).fill("interlinea");
  await expect(page.locator("[data-settings]")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Il testo nell'editor");
  await page.getByRole("searchbox", { name: "Cerca nelle impostazioni" }).fill("");
  // The novel's own look applies while it is open, and leaves the computer's as it was.
  await page.locator('[data-settings="look"]').click();
  await page.getByLabel("Usa un aspetto diverso per questo romanzo").check();
  await page.getByRole("radio", { name: /Notte/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "night");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("dante.app-settings")!).theme)).not.toBe("night");
  await page.locator('nav button[data-section="close"], nav button[title^="Chiudi progetto"]').first().click();
  await expect(page.locator("html")).not.toHaveAttribute("data-palette", "night");
  await page.getByText("Prova il progetto di esempio").click();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "night");
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="look"]').click();
  await page.getByLabel("Usa un aspetto diverso per questo romanzo").uncheck();
  await expect(page.locator("html")).not.toHaveAttribute("data-palette", "night");
});

test("sets the goals and the typography of the novel from the settings", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="measures"]').click();
  await page.getByLabel(/^Lunghezza del romanzo/).fill("90000");
  await page.locator('[data-settings="typography"]').click();
  await page.getByLabel("Dialoghi").selectOption("dash");
  await expect(page.getByRole("complementary", { name: "Tipografia" })).toContainText("—");
  // Statistics and Export read what the settings wrote.
  await page.locator('nav button[data-section="stats"]').click();
  await expect(page.getByRole("spinbutton", { name: /^Lunghezza del romanzo/ })).toHaveValue("90000");
  await page.locator('nav button[data-section="export"]').click();
  await page.locator('[data-export="typography"]').click();
  await expect(page.getByLabel("Dialoghi")).toHaveValue("dash");
});

test("changes a writing shortcut from the settings", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="shortcuts"]').click();
  const bold = page.locator('[data-shortcut="bold"]');
  await expect(bold.locator("kbd")).toHaveText("Ctrl+B");
  // A combination another command has is refused, with the name of that command.
  await bold.getByRole("button", { name: "Cambia" }).click();
  await page.keyboard.press("Control+i");
  await expect(page.getByRole("alert")).toContainText("Corsivo");
  await page.keyboard.press("Control+Shift+b");
  await expect(bold.locator("kbd")).toHaveText("Ctrl+Maiusc+B");
  // The new keys make the text bold, the usual ones no longer do.
  await page.locator('nav button[data-section="manuscript"]').click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.press("Control+b");
  await expect(editor.locator(".cm-line").first()).not.toContainText("**");
  await page.keyboard.press("Control+Shift+b");
  await expect(editor.locator(".cm-line").first()).toContainText("**");
  await page.keyboard.press("Control+z");
  // Back to the usual keys.
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-shortcut="bold"]').getByRole("button", { name: "Ripristina" }).click();
  await expect(page.locator('[data-shortcut="bold"] kbd')).toHaveText("Ctrl+B");
});

test("names the stage under each scene's dot, or the property chosen for it", async ({ page }) => {
  await openSample(page);
  await page.locator(".row .status").first().hover();
  await expect(page.getByRole("tooltip")).toHaveText("Stato: finita");
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="scenes"]').click();
  await page.getByLabel("Il pallino accanto a ogni scena mostra").selectOption("pov");
  await page.locator('nav button[data-section="manuscript"]').click();
  const dot = page.locator(".row", { hasText: "La passeggiata" }).locator(".status");
  await expect(dot).toHaveAttribute("data-hue", "0");
  await dot.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Pov: Don Abbondio");
});

test("goes from the statistics to the very passage", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="stats"]').click();
  const repetition = page.locator("ul.examples").first().locator("li").first();
  const excerpt = (await repetition.locator(".excerpt").innerText()).replace(/^«|»$/g, "");
  await repetition.locator("button.link").click();
  await expect.poll(() => page.evaluate(() => String(getSelection()).replace(/\s+/g, " "))).toBe(excerpt);
  await page.locator('nav button[data-section="stats"]').click();
  const sentence = page.locator("ul.examples").nth(1).locator("li").first();
  const start = (await sentence.locator(".excerpt").innerText()).slice(0, 60);
  await sentence.locator("button.link").click();
  await expect.poll(() => page.evaluate(() => String(getSelection()).replace(/\s+/g, " "))).toMatch(new RegExp(`^${start.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*[.!?…»”]$`));
});

test("opens the exported book with a cover made from a picture of the writer's", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="cover"]').click();
  // A red square as the picture: the cover drawn from it is red where the texts are not.
  const png = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 60;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 40, 60);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator('.cover-picker input[type="file"]').setInputFiles({ name: "copertina.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.locator(".cover-picker")).toContainText("copertina.png");
  await page.locator('nav button[data-section="export"]').click();
  await page.getByRole("radio", { name: /Word/ }).check();
  await page.locator('[data-export="page"]').click();
  await page.getByRole("checkbox", { name: "Apri il libro con la copertina" }).check();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta DOCX" }).click();
  const file = await download;
  const bytes = new Uint8Array(await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks)));
  const zip = unzipSync(bytes);
  const media = Object.keys(zip).filter((name) => name.startsWith("word/media/") && name.endsWith(".png"));
  expect(media.length).toBeGreaterThan(0);
  // The corner of the cover is the picture's red.
  const corner = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    return [...context.getImageData(5, canvas.height - 5, 1, 1).data];
  }, Buffer.from(zip[media[0]]).toString("base64"));
  expect(corner.slice(0, 3)).toEqual([255, 0, 0]);
});

test("moves a scene to the Laboratory and copies it back into a chapter", async ({ page }) => {
  await openSample(page);
  const tree = page.getByRole("tree");
  const scene = tree.locator(".row.scene").nth(1);
  const title = (await scene.locator(".label").innerText()).trim();
  await scene.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Sposta in…" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("tab", { name: "Laboratorio" }).click();
  await dialog.getByRole("option", { name: "Laboratorio" }).click();
  await dialog.getByRole("button", { name: "Sposta", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(tree.getByText(title, { exact: true })).toHaveCount(0);

  // In Notes, the scene is a note of the Laboratory: a copy goes back at the start of the first chapter.
  await page.locator('nav button[data-section="notes"]').click();
  const note = page.locator(".file-tree .row").filter({ hasText: title });
  await expect(note).toBeVisible();
  await note.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Copia in…" }).click();
  await dialog.getByRole("tab", { name: "Manoscritto" }).click();
  await dialog.getByRole("searchbox").fill("bravi");
  await dialog.getByRole("option").nth(1).click();
  await dialog.getByRole("radio", { name: "Dentro, all'inizio" }).check();
  await dialog.getByRole("button", { name: "Copia", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(note).toBeVisible();
  await page.locator('nav button[data-section="manuscript"]').click();
  await expect(tree.getByText(title, { exact: true })).toHaveCount(1);
});

test("moves a scene several places with the keyboard, without clicking it again", async ({ page }) => {
  await openSample(page);
  // A chapter with at least three scenes: the first of them goes down twice.
  const chapter = page.locator('li[role="treeitem"]').filter({ has: page.locator(":scope > ul > li:nth-child(3) > .row.scene") }).first();
  const scenes = chapter.locator(":scope > ul > li > .row.scene .label");
  const first = await scenes.nth(0).innerText();
  await chapter.locator(":scope > ul > li > .row.scene").first().click();
  await page.keyboard.press("ControlOrMeta+Alt+ArrowDown");
  await expect(scenes.nth(1)).toHaveText(first);
  await page.keyboard.press("ControlOrMeta+Alt+ArrowDown");
  await expect(scenes.nth(2)).toHaveText(first);
  await page.keyboard.press("ControlOrMeta+Alt+ArrowUp");
  await expect(scenes.nth(1)).toHaveText(first);
});

test("closes a dialog with Esc straight after opening it, and keeps Tab inside", async ({ page }) => {
  await openSample(page);
  const trash = page.getByRole("button", { name: "Cestino", exact: true });
  await trash.click();
  const dialog = page.getByRole("dialog", { name: "Cestino" });
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trash).toBeFocused();
});

test("takes back a scene moved by mistake", async ({ page }) => {
  await openSample(page);
  const rows = page.getByRole("tree").getByRole("treeitem");
  const before = await rows.allInnerTexts();
  await page.getByRole("treeitem", { name: "La passeggiata" }).click();
  await page.keyboard.press("ControlOrMeta+Alt+ArrowDown");
  await expect.poll(() => rows.allInnerTexts()).not.toEqual(before);
  await expect(page.getByRole("status").filter({ hasText: "Spostamento fatto." })).toBeVisible();
  await page.getByRole("button", { name: "Annulla", exact: true }).click();
  await expect.poll(() => rows.allInnerTexts()).toEqual(before);
  await expect(page.getByRole("status").filter({ hasText: "Spostamento fatto." })).toBeHidden();
});

test("sets a property on several scenes at once", async ({ page }) => {
  await openSample(page);
  await page.getByRole("treeitem", { name: "Il nome" }).click();
  await page.getByRole("treeitem", { name: "Lucia" }).click({ modifiers: ["ControlOrMeta"] });
  await page.getByRole("treeitem", { name: "Lucia" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Imposta una proprietà alle 2 scene…" }).click();
  const dialog = page.getByRole("dialog", { name: "Una proprietà per 2 scene" });
  await dialog.getByRole("combobox", { name: "Proprietà", exact: true }).selectOption("stato");
  await dialog.getByRole("combobox", { name: "stato", exact: true }).selectOption("rivista");
  await dialog.getByRole("button", { name: "Applica a 2 scene" }).click();
  await expect(dialog).toBeHidden();
  for (const scene of ["Il nome", "Lucia"]) {
    await page.getByRole("treeitem", { name: scene }).click();
    await expect(page.locator("aside.side").getByLabel("stato", { exact: true })).toHaveValue("rivista");
  }
});

test("saves the export choices as a profile and goes back to them", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="export"]').click();
  const saved = page.getByRole("combobox", { name: "Profilo salvato" });
  await page.locator("label.format", { hasText: "EPUB" }).click();
  await page.getByLabel("Nome del profilo").fill("Per il lettore");
  await page.getByRole("button", { name: "Salva profilo" }).click();
  await expect(saved).toHaveValue("Per il lettore");
  // Another choice: the page no longer shows the profile, until it is chosen again.
  await page.locator("label.format", { hasText: "Word" }).click();
  await expect(saved).toHaveValue("");
  await saved.selectOption("Per il lettore");
  await expect(page.getByRole("radio", { name: /EPUB/ })).toBeChecked();
});

test("sets a footnote apart from the text it is written in", async ({ page }) => {
  await openSample(page);
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.type("Milano ^[Allora sotto la Spagna.] era lontana. ");
  await expect(editor.locator(".md-footnote").first()).toHaveText("^[Allora sotto la Spagna.]");
  await expect(editor).toContainText("era lontana.");
});

test("takes a snapshot of the whole manuscript and goes back to it", async ({ page }) => {
  await openSample(page);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="upkeep"]').click();
  await page.getByRole("textbox", { name: "Nome, per esempio Prima stesura" }).fill("Prima stesura");
  await page.getByRole("button", { name: "Crea istantanea" }).click();
  await expect(page.getByText("«Prima stesura» creata")).toBeVisible();
  // Something written after it goes away when the manuscript is taken back.
  await page.locator('nav button[data-section="manuscript"]').click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.type("Una frase di troppo. ");
  await expect(editor).toContainText("Una frase di troppo.");
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="upkeep"]').click();
  await page.getByRole("list", { name: "Istantanea di tutto il manoscritto" }).getByRole("button", { name: "Ripristina" }).click();
  await expect(page.getByText("Scene riportate a quel punto: 1.")).toBeVisible();
  await page.locator('nav button[data-section="manuscript"]').click();
  await expect(page.locator(".cm-content").first()).toContainText("L’historia si può veramente deffinire");
  await expect(page.locator(".cm-content").filter({ hasText: "Una frase di troppo." })).toHaveCount(0);
});

test("imports a Markdown file from the single import button", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("dante.app-settings", JSON.stringify({ language: "it", userName: "Prova" }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Importa da altro formato…" }).click();
  const dialog = page.getByRole("dialog", { name: "Da cosa vuoi importare?" });
  await expect(dialog.getByRole("button", { name: /Scrivener/ })).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), dialog.getByRole("button", { name: /Word, OpenDocument, EPUB, RTF, Markdown o testo/ }).click()]);
  await chooser.setFiles({ name: "Il viaggio.md", mimeType: "text/markdown", buffer: Buffer.from("# Capitolo uno\n\nArrivò a Bari di sera.\n\n# Capitolo due\n\nRipartì all'alba.\n") });
  const preview = page.getByRole("dialog", { name: /Il viaggio\.md/ });
  await expect(preview).toContainText("Capitolo uno");
  await expect(preview).toContainText("2 capitoli");
});

test("makes a new view from a template", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="views"]').click();
  await page.getByRole("button", { name: "+ Nuova vista" }).click();
  await page.getByRole("textbox", { name: "Nome della nuova vista" }).fill("Personaggi in tabella");
  await page.getByRole("combobox", { name: "Da che cosa partire" }).selectOption("characters");
  await page.getByRole("button", { name: "Crea", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Personaggi in tabella" })).toBeVisible();
  await expect(page.getByRole("table").getByText("Don Abbondio").first()).toBeVisible();
});

test("runs a command from the quick search", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="search"]').click();
  const box = page.getByRole("searchbox", { name: "Cerca in note e file" });
  await box.fill("> statistiche");
  await expect(page.getByRole("list", { name: "Comandi" }).getByRole("button")).toHaveText(["Vai a: Statistiche"]);
  await box.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Statistiche" })).toBeVisible();
});

test("brings the bars out at the top edge in full screen and hides them again", async ({ page }) => {
  await openSample(page);
  await page.getByRole("button", { name: "Schermo intero" }).click();
  const bars = page.locator(".bars.edge-top");
  await expect(bars).toBeVisible();
  await expect(bars).not.toHaveClass(/shown/);
  // The browser goes to full screen after Dante does, and a move made meanwhile can be lost.
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  // The mouse rests on the top edge: the bars come out, and stay while it is over them.
  await expect(async () => {
    await page.mouse.move(400, 300);
    await page.mouse.move(400, 1);
    await expect(bars).toHaveClass(/shown/, { timeout: 1000 });
  }).toPass();
  await page.mouse.move(400, 20);
  await page.waitForTimeout(500);
  await expect(bars).toHaveClass(/shown/);
  // Still so when the mouse stops while they are coming in, before they are under it.
  await page.mouse.move(400, 500);
  await expect(bars).not.toHaveClass(/shown/);
  await page.mouse.move(400, 1);
  await page.evaluate(() => new Promise<void>((done) => {
    const top = document.querySelector(".bars.edge-top")!;
    const watch = new MutationObserver(() => (watch.disconnect(), done()));
    watch.observe(top, { attributeFilter: ["class"] });
  }));
  await page.mouse.move(400, 24);
  await page.waitForTimeout(800);
  await expect(bars).toHaveClass(/shown/);
  // Back over the text they go away.
  await page.mouse.move(400, 500);
  await expect(bars).not.toHaveClass(/shown/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".bars.edge-top")).toHaveCount(0);
});

test("opens the novel again on the scene and the view left last time", async ({ page }) => {
  await openSample(page);
  // The second scene of a chapter with several, shown alone.
  const chapter = page.locator('li[role="treeitem"]').filter({ has: page.locator(":scope > ul > li:nth-child(3) > .row.scene") }).first();
  const scene = chapter.locator(":scope > ul > li > .row.scene").nth(1);
  const name = await scene.locator(".label").innerText();
  await scene.click();
  await page.getByRole("button", { name: "Scena", exact: true }).first().click();
  await expect(page.locator(".cm-content")).toHaveCount(1);
  const text = (await page.locator(".cm-content").first().innerText()).slice(0, 40);
  await page.locator('nav button[data-section="close"]').click();
  await page.getByRole("button", { name: "Prova il progetto di esempio" }).click();
  await expect(page.getByRole("tree")).toBeVisible();
  await expect(page.locator(".cm-content")).toHaveCount(1);
  await expect(page.locator(".cm-content").first()).toContainText(text);
  await expect(page.locator('.row.scene[aria-selected="true"] .label, .row.scene.selected .label').first()).toHaveText(name);
});

test("jots a quick note down from the commands", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="search"]').click();
  const box = page.getByRole("searchbox", { name: "Cerca in note e file" });
  await box.fill("> appunto");
  await expect(page.getByRole("list", { name: "Comandi" }).getByRole("button")).toHaveText(["Appunto veloce"]);
  await box.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Note" })).toBeVisible();
  await expect(page.getByText(/^Appunto \d{4}-\d{2}-\d{2} \d{2}\.\d{2}$/).first()).toBeVisible();
  await expect(page.getByText("Appunti veloci").first()).toBeVisible();
});

test("draws a diagram, formulas included, also where regular expressions cannot look behind", async ({ page }) => {
  // The Mac window on macOS 10.15 is Safari 15.6: a library that builds such an expression fails there.
  await page.addInitScript(() => {
    const refuse = (source: unknown) => {
      if (/\(\?<[=!]/.test(String(source instanceof Object && "source" in source ? source.source : source))) throw new SyntaxError("Invalid regular expression: invalid group specifier name");
    };
    window.RegExp = new Proxy(RegExp, {
      construct: (target, args) => (refuse(args[0]), new target(...(args as [string, string?]))),
      apply: (target, _self, args) => (refuse(args[0]), target(...(args as [string, string?]))),
    });
  });
  await openSample(page);
  await page.locator(".cm-content").first().click();
  await page.keyboard.press("Control+Home");
  await page.keyboard.insertText('```mermaid\nflowchart TD\n  a["1 · Inizio"] --> b["$$x^2$$"]\n```\n\n');
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".md-mermaid-box svg .node")).toHaveCount(2);
  await expect(page.locator(".md-mermaid-box .katex, .md-mermaid-box math").first()).toBeAttached();
  await expect(page.locator(".md-mermaid-error")).toHaveCount(0);
});

test("gives the novel a calendar of its own, and a scene a date in it", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="calendar"]').click();
  await page.getByLabel("Questo romanzo ha un calendario suo").check();
  await page.getByLabel("Nome del mese 2").fill("Brumaio");
  await page.getByLabel("Nome del mese 2").press("Tab");
  await page.getByRole("button", { name: "Aggiungi un'era" }).click();
  await page.getByLabel("Nome dell'era 1").fill("TE");
  await page.getByLabel("Nome dell'era 1").press("Tab");
  await expect(page.getByRole("complementary", { name: "Come si scrivono le date" })).toContainText("1 Gennaio 412 TE");
  await page.locator('nav button[data-section="manuscript"]').click();
  await page.getByRole("treeitem", { name: "L’incontro" }).click();
  // The date it had, in numbers, reads in the new calendar too.
  const date = page.getByRole("group", { name: "data", exact: true });
  await expect(date.getByLabel("Anno")).toHaveValue("1628");
  await date.getByLabel("Mese").selectOption("Brumaio");
  await expect(date.locator(".weekday")).not.toBeEmpty();
  await page.locator('nav button[data-section="views"]').click();
  await page.getByRole("button", { name: "Tempo della storia" }).click();
  await expect(page.locator(".when").first()).toHaveText("7 Brumaio 1628 TE");
});

test("shows who is in which chapter, and what ties the characters", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="views"]').click();
  await page.getByRole("button", { name: "Nuova vista" }).click();
  await page.getByLabel("Nome della nuova vista").fill("Presenze");
  await page.getByLabel("Da che cosa partire").selectOption("presence");
  await page.getByRole("button", { name: "Crea", exact: true }).click();
  const grid = page.locator("table.presence");
  await expect(grid.getByRole("rowheader", { name: "Don Abbondio" })).toBeVisible();
  await expect(grid.getByRole("button", { name: /^Don Abbondio · .*nominato \d+ volte/ }).first()).toBeVisible();
  // The same cards as a graph: untied ones are listed below.
  await page.getByRole("button", { name: "Grafo" }).click();
  await expect(page.locator("svg .node").first()).toBeVisible();
  await expect(page.locator("svg .tie").first()).toBeVisible();
  // A name dragged keeps its place in the view.
  const node = page.locator("svg .node").first();
  const box = (await node.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Riordina da capo" })).toBeVisible();
  // A click on a mark opens the scene that names the card.
  await page.getByRole("button", { name: "Presenze" }).last().click();
  await grid.getByRole("button", { name: /^Perpetua · .*nominato/ }).first().click();
  await expect(page.locator(".cm-content").filter({ hasText: "Perpetua" }).first()).toBeVisible();
});

test("takes a story outline and gives its moments a scene", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="structure"]').click();
  await page.getByLabel("Modello", { exact: true }).selectOption("seven");
  await page.getByRole("button", { name: "Usa questo modello" }).click();
  // The view that follows the moments opens at once.
  await expect(page.getByText("0 momenti su 7 hanno una scena")).toBeVisible();
  await page.getByLabel("Scena per «Gancio»").selectOption({ label: "La passeggiata" });
  await expect(page.getByText("1 momenti su 7 hanno una scena")).toBeVisible();
  await expect(page.getByRole("listitem", { name: "Gancio" })).toContainText("qui al");
  await page.getByRole("listitem", { name: "Gancio" }).getByRole("button", { name: "La passeggiata", exact: true }).click();
  // The scene has the moment among its properties, with the others to choose from.
  await expect(page.getByRole("button", { name: "Gancio", pressed: true })).toBeVisible();
});

test("proposes cards for the names of a text just imported", async ({ page }) => {
  await openSample(page);
  const text = "# Il ritorno\n\nLa mattina Tonio Riva scese al molo. Al molo Tonio trovò Gervaso, e a Gervaso chiese del battello. Poi Tonio e Gervaso partirono per Malgrate; a Malgrate pioveva, e in Malgrate restarono.\n";
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Importa un documento…" }).click()]);
  await chooser.setFiles({ name: "Il ritorno.md", mimeType: "text/markdown", buffer: Buffer.from(text) });
  await page.getByRole("dialog", { name: /Il ritorno\.md/ }).getByRole("button", { name: "Importa", exact: true }).click();
  const names = page.getByRole("dialog", { name: "Trova nomi nel testo" });
  await expect(names).toContainText("Tonio Riva");
  await names.getByRole("button", { name: "Compila con le proposte" }).click();
  await names.getByLabel("Tipo della scheda «Malgrate»").selectOption({ label: "Luogo" });
  // Gervaso is another name of a card there is already, found by typing part of it.
  await names.getByRole("group", { name: "Che cosa fare di «Gervaso»" }).getByRole("button", { name: "Altro nome di…" }).click();
  const field = names.getByRole("combobox", { name: "Scheda di «Gervaso»" });
  await field.fill("abbon");
  await expect(names.getByRole("option").first()).toContainText("Don Abbondio");
  await field.press("Enter");
  await expect(names.getByRole("listitem", { name: "Gervaso" })).toContainText("Don Abbondio");
  await names.getByRole("button", { name: /^Applica le scelte/ }).click();
  await expect(names.getByRole("status")).toContainText("Schede create: 3 · altri nomi aggiunti: 1");
  await expect(names.getByRole("listitem")).toHaveCount(0);
  await names.getByRole("button", { name: "Chiudi" }).click();
  await page.locator('nav button[data-section="codex"]').click();
  // The search of names is a button of the Bible, in sight.
  await page.getByRole("button", { name: "Nomi senza scheda" }).click();
  await expect(names).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Tonio Riva" }).click();
  // The shorter form found in the text is among the card's other names.
  await expect(page.locator(".codex")).toContainText("Tonio");
});

test("keeps only what writing needs in the essential view, and gives the rest back", async ({ page }) => {
  await openSample(page);
  const nav = page.getByRole("navigation", { name: "Sezioni" });
  await page.getByRole("button", { name: "Altro" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Vista essenziale" }).click();
  await expect(nav.getByRole("button", { name: "Tabelle e bacheche" })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: "Bibbia" })).toBeVisible();
  await expect(page.getByLabel("Sinossi")).toHaveCount(0);
  // The panel, when asked for, holds the status, the synopsis and the length.
  await page.getByRole("button", { name: "Mostra il pannello a destra" }).click();
  await expect(page.getByLabel("Sinossi")).toBeVisible();
  await expect(page.getByText("Istantanee", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Mostra tutto" }).click();
  await expect(page.getByText("Istantanee", { exact: true })).toBeVisible();
  // What left the bar is still among the commands, and shows in the bar while it is open.
  await nav.getByRole("button", { name: "Cerca" }).click();
  await page.keyboard.type(">tabelle");
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("button", { name: "Tabelle e bacheche" })).toBeVisible();
  await nav.getByRole("button", { name: "Cerca" }).click();
  await page.keyboard.type(">completa");
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("button", { name: "Statistiche" })).toBeVisible();
});

test("turns the novel into a series, adds a book and exports it on its own", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="series"]').click();
  await page.getByLabel("Titolo della serie").fill("Storie lombarde");
  await page.getByRole("button", { name: "Trasforma in serie" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ora è una serie" })).toBeVisible();
  await page.getByLabel("Titolo del libro").fill("Il ritorno");
  await page.getByRole("button", { name: "Aggiungi", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Aggiunto il libro «Il ritorno»" })).toBeVisible();

  await page.locator('nav button[data-section="manuscript"]').click();
  const tree = page.getByRole("tree");
  const last = tree.locator('.row[data-path*="Il ritorno"]');
  await expect(last.filter({ hasText: "Capitolo 1" })).toHaveCount(1);
  await last.filter({ hasText: "Scena senza titolo" }).click();
  await page.locator(".cm-content").first().click();
  await page.keyboard.type("Renzo torna a casa.");
  // The whole of the book, and not of the series.
  await page.getByRole("button", { name: "Libro", exact: true }).and(page.locator("[aria-pressed]")).click();
  await expect(page.locator(".cm-content")).toHaveCount(1);

  await page.locator('nav button[data-section="export"]').click();
  await page.locator('[data-export="paratext"]').click();
  await expect(page.getByText("Queste sono le pagine di «Il ritorno».")).toBeVisible();
  await page.getByLabel("Dedica").fill("A Lucia");
  await page.locator('[data-export="format"]').click();
  await page.getByText("Un unico file .md").click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta Markdown" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toContain("Il_ritorno");
  const text = await (await import("node:fs/promises")).readFile(await file.path(), "utf8");
  expect(text).toContain("Renzo torna a casa.");
  expect(text).toContain("A Lucia");
  expect(text).not.toContain("Capitolo 2");
  // The first book has no part in that dedication.
  await page.locator("label").filter({ hasText: /^Libro/ }).locator("select").selectOption("I promessi sposi");
  await page.locator('[data-export="paratext"]').click();
  await expect(page.getByLabel("Dedica")).toHaveValue("");

  await page.locator('nav button[data-section="stats"]').click();
  await page.locator("label").filter({ hasText: /^Libro/ }).locator("select").selectOption("Il ritorno");
  await expect(page.getByText("4 Parole", { exact: true })).toBeVisible();
});

test("brings a novel from another project into a series, merging a character they share", async ({ page }) => {
  // Without folders to choose, Dante keeps the novels in the browser, as on a phone.
  await page.addInitScript(() => {
    delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
    localStorage.setItem("dante.app-settings", JSON.stringify({ language: "it", userName: "Prova", checkUpdates: false }));
  });
  const create = async (title: string, text: string) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuovo progetto" }).click();
    await page.getByRole("textbox", { name: "Titolo", exact: true }).fill(title);
    await page.getByRole("button", { name: "Crea", exact: true }).click();
    await expect(page.getByRole("tree")).toBeVisible();
    await page.locator(".cm-content").first().click();
    await page.keyboard.type(text);
    await page.locator('nav button[data-section="codex"]').click();
    await page.getByRole("button", { name: "Nuovo: Personaggio" }).click();
    await page.keyboard.type("Anna");
    await page.keyboard.press("Enter");
    await expect(page.locator(".cm-content").first()).toBeVisible();
    await page.waitForTimeout(1200);
  };
  await create("Il ritorno", "Anna torna al lago.");
  await create("Il lago", "Anna parte.");
  await page.locator('nav button[data-section="settings"]').click();
  await page.locator('[data-settings="series"]').click();
  await page.getByLabel("Titolo della serie").fill("Le storie del lago");
  await page.getByRole("button", { name: "Trasforma in serie" }).click();
  await page.getByRole("button", { name: "Tra i progetti recenti" }).click();
  await page.getByRole("button", { name: "Il ritorno", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Anna")).toHaveValue("merge");
  await dialog.getByRole("button", { name: "Aggiungi alla serie" }).click();
  await expect(page.getByRole("status").filter({ hasText: "«Il ritorno» è nella serie. Schede aggiunte: 0; unite: 1." })).toBeVisible();
  await page.locator('nav button[data-section="manuscript"]').click();
  await expect(page.getByRole("tree").locator(".row.book")).toHaveText([/Il lago/, /Il ritorno/]);
  await page.getByRole("tree").locator('.row.scene[data-path*="Il ritorno"]').click();
  await expect(page.locator(".cm-content").first()).toContainText("Anna torna al lago.");
});

test("gives up a story outline after taking it", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="views"]').click();
  await page.getByRole("button", { name: "+ Nuova vista" }).click();
  await page.getByRole("textbox", { name: "Nome della nuova vista" }).fill("Momenti");
  await page.getByRole("combobox", { name: "Da che cosa partire" }).selectOption("structure");
  await page.getByRole("button", { name: "Crea", exact: true }).click();
  await page.getByRole("button", { name: "Usa questo modello" }).click();
  await page.getByLabel("Scena per «Climax»").selectOption({ label: "La passeggiata" });
  await page.getByRole("button", { name: "Togli il modello" }).click();
  const dialog = page.getByRole("dialog", { name: "Togli il modello" });
  await dialog.getByLabel("Toglili anche dalle scene").check();
  await dialog.getByRole("button", { name: "Togli", exact: true }).click();
  await expect(page.getByRole("button", { name: "Usa questo modello" })).toBeVisible();
  await page.getByRole("button", { name: "Usa questo modello" }).click();
  await expect(page.getByRole("listitem", { name: "Climax" }).getByRole("button", { name: "La passeggiata", exact: true })).toHaveCount(0);
});

test("shows in the tree the scene on screen, opening its chapter", async ({ page }) => {
  await openSample(page);
  const row = page.getByRole("tree").locator(".row.scene", { hasText: "L’incontro" });
  await row.click();
  await page.getByRole("button", { name: "Comprimi tutto" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Mostra nell'albero la scena aperta" }).click();
  await expect(row).toBeInViewport();
  await expect(row).toHaveClass(/selected/);
});

test("puts the properties in the order chosen, in every scene", async ({ page }) => {
  await openSample(page);
  const names = page.locator(".prop .name");
  await page.getByRole("tree").locator(".row.scene", { hasText: "La passeggiata" }).click();
  await expect(names.nth(1)).toBeVisible();
  const last = (await names.allInnerTexts()).at(-1)!;
  await page.getByRole("button", { name: "Ordina", exact: true }).click();
  const up = page.getByRole("button", { name: `Sposta su «${last}»` });
  while (await up.isEnabled()) {
    await up.click();
    await page.waitForTimeout(150);
  }
  await page.getByRole("button", { name: "Fine", exact: true }).click();
  await expect(names.first()).toHaveText(last);
  await page.getByRole("tree").locator(".row.scene", { hasText: "L’incontro" }).click();
  await expect(names.first()).toHaveText(last);
});

test("draws a new relationship and counts the ages of the characters", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="views"]').click();
  const create = async (name: string, from: string) => {
    await page.getByRole("button", { name: "+ Nuova vista" }).click();
    await page.getByRole("textbox", { name: "Nome della nuova vista" }).fill(name);
    await page.getByRole("combobox", { name: "Da che cosa partire" }).selectOption(from);
    await page.getByRole("button", { name: "Crea", exact: true }).click();
  };
  await create("Legami", "graph");
  await page.getByRole("button", { name: "+ Nuova relazione" }).click();
  const form = page.getByRole("form", { name: "Nuova relazione" });
  await form.getByRole("combobox", { name: "Da quale scheda" }).fill("perp");
  await page.keyboard.press("Enter");
  await form.getByLabel("Relazione", { exact: true }).fill("sgrida");
  await form.getByRole("combobox", { name: "A quale scheda" }).fill("abbondio");
  await page.keyboard.press("Enter");
  await form.getByRole("button", { name: "Aggiungi", exact: true }).click();
  await expect(page.locator("svg .tie", { hasText: "sgrida" })).toHaveCount(1);

  // Both ways at once, each with its name, then taken off from the line.
  await form.getByRole("combobox", { name: "A quale scheda" }).fill("lucia");
  await page.keyboard.press("Enter");
  await form.getByLabel("Relazione", { exact: true }).fill("serve");
  await form.getByLabel("Direzione").selectOption("each");
  await form.getByLabel("Relazione dalla seconda").fill("comanda");
  await expect(form).toContainText("Lucia Mondella: comanda Perpetua");
  await form.getByRole("button", { name: "Aggiungi", exact: true }).click();
  await expect(page.locator("svg .tie", { hasText: "serve" }).filter({ hasText: "comanda" })).toHaveCount(1);
  await page.getByRole("button", { name: "Lucia Mondella e Perpetua: apri le relazioni" }).press("Enter");
  await page.getByRole("button", { name: "Togli «comanda»" }).click();
  await expect(page.locator("svg .tie", { hasText: "comanda" })).toHaveCount(0);
  await expect(page.locator("svg .tie", { hasText: "serve" })).toHaveCount(1);

  // A group around some cards.
  await page.getByRole("button", { name: "+ Nuovo gruppo" }).click();
  const group = page.getByRole("form", { name: "Nuovo gruppo" });
  await group.getByLabel("Nome del gruppo").fill("Casa Mondella");
  for (const who of ["lucia", "agnese"]) {
    await group.getByRole("combobox", { name: "Chi ne fa parte" }).fill(who);
    await page.keyboard.press("Enter");
  }
  await group.getByRole("button", { name: "Salva il gruppo" }).click();
  await expect(page.getByRole("button", { name: "Cambia il gruppo «Casa Mondella»" })).toBeVisible();

  await create("Anni", "ages");
  await page.getByRole("button", { name: "Prepara le proprietà" }).click();
  await page.locator('nav button[data-section="codex"]').click();
  await page.getByRole("button", { name: "Perpetua" }).first().click();
  await page.getByRole("button", { name: "+ nascita" }).click();
  await page.locator('.prop input[type="date"]').first().fill("1580-03-01");
  await page.keyboard.press("Enter");
  await page.locator('nav button[data-section="manuscript"]').click();
  await page.getByRole("tree").locator(".row.scene", { hasText: "La passeggiata" }).click();
  await page.getByLabel("data", { exact: true }).fill("1628-11-07");
  await page.keyboard.press("Enter");
  // A date can have its time too.
  await page.getByRole("button", { name: "+ Ora" }).click();
  await page.getByLabel("Ora di «data»").fill("17:30");
  await page.keyboard.press("Enter");
  await page.locator('nav button[data-section="views"]').click();
  await page.getByRole("button", { name: "Anni", exact: true }).first().click();
  await expect(page.getByRole("row", { name: /La passeggiata/ })).toContainText("1628-11-07 17:30");
  await expect(page.getByRole("img", { name: /Perpetua · La passeggiata: 48 anni/ })).toBeVisible();
  await page.getByLabel("Età in").selectOption("days");
  await expect(page.getByRole("img", { name: /Perpetua · La passeggiata: 48 anni, 8 mesi, 6 giorni/ })).toHaveText("48 a 8 m 6 g");
  await page.getByLabel("Scene", { exact: true }).selectOption("present");
  await page.getByRole("combobox", { name: "Personaggi" }).fill("renzo");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Schede senza «nascita»: Renzo Tramaglino.")).toBeVisible();
  await page.getByRole("button", { name: "Togli «Renzo Tramaglino»" }).click();
  await expect(page.getByRole("row", { name: /La passeggiata/ })).toHaveCount(0);
  await expect(page.getByRole("row", { name: /^Perpetua/ })).toBeVisible();
});

test("deletes a card of the Bible from its menu, and orders properties without offering a pane", async ({ page }) => {
  await openSample(page);
  await page.locator('nav button[data-section="codex"]').click();
  page.on("dialog", (d) => void d.accept());
  await page.locator(".card", { hasText: "Perpetua" }).first().click({ button: "right" });
  await page.getByRole("menuitem", { name: "Elimina…" }).click();
  await expect(page.locator(".card .card-title", { hasText: "Perpetua" })).toHaveCount(0);

  await page.locator('nav button[data-section="manuscript"]').click();
  await page.getByRole("tree").locator(".row.scene", { hasText: "La passeggiata" }).click();
  await page.getByRole("button", { name: "Ordina", exact: true }).click();
  const drag = (selector: string, text: string) =>
    page.locator(selector, { hasText: text }).first().evaluate((el) => el.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: new DataTransfer() })));
  await drag(".sort li", "pov");
  await expect(page.locator(".drop-beside")).toHaveCount(0);
});
