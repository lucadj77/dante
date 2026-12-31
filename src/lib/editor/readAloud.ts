import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";

const reading = StateEffect.define<{ from: number; to: number } | null>();
const mark = Decoration.mark({ class: "cm-reading" });

/** The sentence being read aloud, marked in the text; it follows the text as it changes. */
export const readingMark = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    let next = value.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(reading)) continue;
      next = e.value && e.value.to > e.value.from ? Decoration.set([mark.range(e.value.from, Math.min(e.value.to, tr.newDoc.length))]) : Decoration.none;
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** Marks the sentence being read and brings it into view; null takes the mark away. */
export function showReading(view: EditorView, range: { from: number; to: number } | null): void {
  view.dispatch({ effects: range ? [reading.of(range), EditorView.scrollIntoView(range.from, { y: "center" })] : [reading.of(null)] });
}
