// The essential view: the window with only what writing needs. Nothing is taken away, what is
// hidden stays in the commands of the search (">"). It belongs to this computer.

import { app, saveAppSettings } from "$lib/state.svelte";
import { keepRight, layout } from "./layout.svelte";

const KEY = "dante.before-essential";

/** Turns the essential view on or off. What it closes comes back as it was when it is turned off. */
export function setEssential(on: boolean) {
  if (on === app.settings.essential) return;
  if (on) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ right: layout.keptRight, namedNotes: app.settings.namedNotes }));
    } catch {
      // Without a memory the usual ones come back.
    }
    keepRight(false);
    saveAppSettings({ ...app.settings, essential: true, namedNotes: false });
    return;
  }
  let before = { right: true, namedNotes: true };
  try {
    before = { ...before, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    // Damaged: the usual ones.
  }
  // What was turned on meanwhile stays on.
  keepRight(layout.keptRight || !!before.right);
  saveAppSettings({ ...app.settings, essential: false, namedNotes: app.settings.namedNotes || !!before.namedNotes });
}
