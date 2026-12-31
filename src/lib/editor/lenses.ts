import { RangeSetBuilder, type Extension } from "@codemirror/state";
import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from "@codemirror/view";
import { lensRanges, type Lens, type LensOptions } from "$lib/core/lenses";

/** Marks in the text what the lens looks for: dialogue, words used again nearby, long sentences. */
export function lensMarks(lens: Lens, options: LensOptions): Extension {
  const mark = Decoration.mark({ class: `cm-lens cm-lens-${lens}` });
  const build = (view: EditorView): DecorationSet => {
    const builder = new RangeSetBuilder<Decoration>();
    for (const r of lensRanges(view.state.doc.toString(), lens, options)) if (r.to > r.from) builder.add(r.from, r.to, mark);
    return builder.finish();
  };
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = build(view);
      }
      update(update: ViewUpdate) {
        if (update.docChanged) this.decorations = build(update.view);
      }
    },
    { decorations: (v) => v.decorations },
  );
}
