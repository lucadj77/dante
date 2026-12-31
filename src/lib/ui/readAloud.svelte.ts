// Reading the text aloud with the voices of the system: from the cursor to the end of the
// scene, a sentence at a time, each marked in the text while it is said.

import type { EditorView } from "@codemirror/view";
import { pickVoice, spokenParts, type SpokenPart } from "$lib/core/readAloud";
import { showReading } from "$lib/editor/readAloud";

const RATE_KEY = "dante.read-aloud-rate";
export const RATES = [0.8, 1, 1.2, 1.5];

function savedRate(): number {
  try {
    const rate = Number(localStorage.getItem(RATE_KEY));
    return RATES.includes(rate) ? rate : 1;
  } catch {
    return 1;
  }
}

export const reader = $state({ on: false, paused: false, rate: savedRate() });

/** Whether this system can read aloud at all. */
export const canReadAloud = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

let view: EditorView | null = null;
let parts: SpokenPart[] = [];
let next = 0;
let language = "en";
// Each start has its number, so that the end of a sentence stopped meanwhile is not taken for the next one's.
let run = 0;

function say() {
  const mine = run;
  const part = parts[next];
  if (!view || !part) {
    stopReading();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(part.text);
  const voice = pickVoice(speechSynthesis.getVoices(), language);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? language;
  utterance.rate = reader.rate;
  utterance.onend = () => {
    if (mine !== run) return;
    next++;
    say();
  };
  utterance.onerror = () => {
    if (mine === run) stopReading();
  };
  try {
    showReading(view, part);
  } catch {
    // The scene was closed: nothing to mark, and nothing more to read.
    stopReading();
    return;
  }
  speechSynthesis.speak(utterance);
}

/** Starts reading in this editor from its cursor; what was being read stops. */
export function readAloud(editor: EditorView, lang: string): void {
  if (!canReadAloud()) return;
  stopReading();
  view = editor;
  language = lang;
  const { from, to } = editor.state.selection.main;
  parts = spokenParts(editor.state.doc.toString(), from);
  // A selection is read alone.
  if (to > from) parts = parts.filter((p) => p.from < to);
  next = 0;
  if (!parts.length) return;
  run++;
  reader.on = true;
  reader.paused = false;
  say();
}

export function pauseReading(): void {
  if (!reader.on) return;
  if (reader.paused) speechSynthesis.resume();
  else speechSynthesis.pause();
  reader.paused = !reader.paused;
}

export function stopReading(): void {
  run++;
  if (canReadAloud()) speechSynthesis.cancel();
  if (view) {
    try {
      showReading(view, null);
    } catch {
      // The editor is gone with its scene.
    }
  }
  view = null;
  parts = [];
  reader.on = false;
  reader.paused = false;
}

/** Stops the reading if it is in this editor, which is about to close. */
export function stopReadingIn(editor: EditorView): void {
  if (view === editor) stopReading();
}

/** The next speed; the sentence being read starts again at it. */
export function changeRate(): void {
  reader.rate = RATES[(RATES.indexOf(reader.rate) + 1) % RATES.length];
  try {
    localStorage.setItem(RATE_KEY, String(reader.rate));
  } catch {
    // Kept for this session only.
  }
  if (!reader.on || reader.paused) return;
  run++;
  speechSynthesis.cancel();
  say();
}
