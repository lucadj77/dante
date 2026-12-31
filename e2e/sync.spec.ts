import { expect, test, type Page } from "@playwright/test";
import { FakeDrive } from "./drive";

// The sync Dante makes by itself, on a novel kept in the browser as on a phone, with a
// Google Drive that exists only for the test.

async function openNovel(page: Page, drive: FakeDrive, settings: Record<string, unknown> = {}) {
  await drive.attach(page);
  await page.addInitScript((more) => {
    delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
    if (!localStorage.getItem("dante.app-settings")) localStorage.setItem("dante.app-settings", JSON.stringify({ language: "it", userName: "Prova", ...more }));
  }, settings);
  await page.goto("/");
  await page.getByRole("button", { name: "Nuovo progetto" }).click();
  await page.getByRole("textbox", { name: "Titolo", exact: true }).fill("Il lago");
  await page.getByRole("button", { name: "Crea", exact: true }).click();
  await page.locator(".cm-content").first().click();
  await page.keyboard.type("Anna arriva al lago.");
}

/** Links the novel to Drive from the cloud, and waits for the first sync. */
async function connect(page: Page) {
  await page.getByRole("button", { name: "Google Drive" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Collega Google Drive" }).click();
  await dialog.getByRole("button", { name: "Sincronizza ora" }).click();
  await expect(dialog.getByText("Inviati a Drive")).toBeVisible();
  await page.keyboard.press("Escape");
}

const reopen = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Il lago" }).first().click();
  await expect(page.locator(".cm-content").first()).toBeVisible();
};
const SCENE = "Scena senza titolo.md";

test("sends to Drive what is written a few seconds after it is saved", async ({ page }) => {
  const drive = new FakeDrive();
  await openNovel(page, drive, { syncOnOpen: false });
  await connect(page);
  expect(drive.text(SCENE)).toContain("Anna arriva al lago.");
  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" Piove.");
  // Nobody presses anything: the sync starts ten seconds after the last save.
  await expect.poll(() => drive.text(SCENE), { timeout: 25_000 }).toContain("Anna arriva al lago. Piove.");
  await expect(page.locator(".cm-content").first()).toContainText("Piove.");
});

test("brings what another device wrote when the novel opens, and joins it with what was written here", async ({ page }) => {
  const drive = new FakeDrive();
  await openNovel(page, drive, { syncAfterSave: false, syncOnClose: false });
  await page.keyboard.press("Enter");
  await page.keyboard.type("Bruno la aspetta.");
  // The sync of the opening, a second and a half later, is not the one to look at.
  await page.waitForTimeout(2000);
  await connect(page);
  // Here the last paragraph changes, on the other device the first one.
  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" Fa freddo.");
  await page.waitForTimeout(1500);
  expect(drive.text(SCENE)).not.toContain("Fa freddo.");
  drive.write(SCENE, (text) => text.replace("Anna arriva", "Anna, stanca, arriva"));
  await reopen(page);
  await expect(page.locator(".cm-content").first()).toContainText("Anna, stanca, arriva al lago.");
  await expect(page.locator(".cm-content").first()).toContainText("Bruno la aspetta. Fa freddo.");
  await expect.poll(() => drive.text(SCENE)).toMatch(/Anna, stanca[\s\S]*Fa freddo\./);
});

test("waits for a tap when Google's permission has run out, without losing anything", async ({ page }) => {
  const drive = new FakeDrive();
  await openNovel(page, drive);
  await connect(page);
  await page.evaluate(() => localStorage.setItem("dante.google.token", JSON.stringify({ token: "old", expires: 0 })));
  const calls = drive.calls;
  await reopen(page);
  await expect(page.locator('[data-section="sync"][data-sync="tap"]')).toBeVisible();
  expect(drive.calls).toBe(calls);
  await page.getByRole("button", { name: "Google Drive" }).click();
  await expect(page.getByText("Google chiede un tocco")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Sincronizza ora" }).click();
  await expect(page.getByText("Tutto era già allineato.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-section="sync"][data-sync="tap"]')).toHaveCount(0);
});
