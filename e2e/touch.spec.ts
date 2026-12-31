import { devices, expect, test, type CDPSession, type Page } from "@playwright/test";

// Dante with a finger, on a screen as narrow as a phone's: the panels come from the edges,
// a long press opens the menus, and the novel is put in order without a mouse.

const { defaultBrowserType: _browser, ...phone } = devices["iPhone 15"];
test.use({ ...phone });

async function openSample(page: Page) {
  await page.addInitScript(() => localStorage.setItem("dante.app-settings", JSON.stringify({ language: "it", userName: "Prova" })));
  await page.goto("/");
  await page.getByRole("button", { name: "Prova il progetto di esempio" }).tap();
  await expect(page.locator(".cm-content").first()).toBeVisible();
}

const touch = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number }[]) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });

async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page);
  await touch(cdp, "touchStart", [from]);
  for (let i = 1; i <= 6; i++) await touch(cdp, "touchMove", [{ x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6 }]);
  await touch(cdp, "touchEnd", []);
}

/** A finger still on an item for longer than a tap. */
async function hold(page: Page, text: string) {
  const box = (await page.getByRole("tree").locator(".row", { hasText: text }).first().boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await touch(cdp, "touchStart", [at]);
  await expect(page.getByRole("menu")).toBeVisible();
  await touch(cdp, "touchEnd", []);
  // Lifting the finger neither chooses an item nor closes the menu.
  await page.waitForTimeout(500);
  await expect(page.getByRole("menu")).toBeVisible();
}

test("opens the panels with a swipe from the edges and closes them the other way", async ({ page }) => {
  await openSample(page);
  const tree = page.getByRole("tree");
  await expect(tree).toBeHidden();
  await swipe(page, { x: 5, y: 400 }, { x: 180, y: 410 });
  await expect(tree).toBeVisible();
  await swipe(page, { x: 250, y: 400 }, { x: 80, y: 405 });
  await expect(tree).toBeHidden();
  const width = page.viewportSize()!.width;
  await swipe(page, { x: width - 5, y: 400 }, { x: width - 180, y: 395 });
  await expect(page.getByLabel("Sinossi")).toBeVisible();
  await swipe(page, { x: 100, y: 400 }, { x: 280, y: 395 });
  await expect(page.getByLabel("Sinossi")).toBeHidden();
  // A swipe in the middle of the text, or one that goes down, opens nothing.
  await swipe(page, { x: 200, y: 400 }, { x: 330, y: 400 });
  await swipe(page, { x: 5, y: 300 }, { x: 60, y: 600 });
  await expect(tree).toBeHidden();
});

test("moves a scene down from the menu of a long press", async ({ page }) => {
  await openSample(page);
  await swipe(page, { x: 5, y: 400 }, { x: 180, y: 400 });
  const scenes = page.getByRole("tree").locator(".row.scene .label");
  await expect(scenes.nth(1)).toHaveText("La passeggiata");
  await hold(page, "La passeggiata");
  await page.getByRole("menuitem", { name: "Sposta giù" }).tap();
  await expect(page.getByRole("menu")).toHaveCount(0);
  if (!(await page.getByRole("tree").isVisible())) await swipe(page, { x: 5, y: 400 }, { x: 180, y: 400 });
  await expect(scenes.nth(1)).toHaveText("L’incontro");
  await expect(scenes.nth(2)).toHaveText("La passeggiata");
});

test("opens a scene with a tap and writes in it", async ({ page }) => {
  await openSample(page);
  await swipe(page, { x: 5, y: 400 }, { x: 180, y: 400 });
  await page.getByRole("tree").locator(".row", { hasText: "Perpetua" }).tap();
  await expect(page.getByRole("tree")).toBeHidden();
  const editor = page.locator(".cm-content").filter({ hasText: "Perpetua" }).last();
  await editor.tap({ position: { x: 60, y: 12 } });
  await page.keyboard.type("Col dito. ");
  await expect(editor).toContainText("Col dito.");
  // Nothing sticks out of the screen, so the page does not slide sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("reaches every section from the bar at the bottom", async ({ page }) => {
  await openSample(page);
  const nav = page.getByRole("navigation", { name: "Sezioni" });
  // A notice on show, such as the one on updates, leaves the bar free.
  await expect(page.locator(".update")).toBeVisible();
  await nav.getByRole("button", { name: "Bibbia" }).tap();
  await expect(page.getByRole("heading", { name: "Bibbia" })).toBeVisible();
  await nav.getByRole("button", { name: "Altro" }).tap();
  await page.getByRole("button", { name: "Statistiche" }).tap();
  await expect(page.getByRole("heading", { name: "Obiettivi" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
