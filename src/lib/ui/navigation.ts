import { getContext, setContext } from "svelte";
import type { CalendarSettings } from "$lib/core/calendar";
import type { LinkHandler } from "$lib/editor/links";

/** What every view can ask of the workspace: opening a path wherever it belongs. */
export interface Navigator {
  /** Opens a note or file of the project in its section, or `beside` it in a pane. */
  open(path: string, beside?: boolean): void;
  /** Reads the project again after a change, so every section and pane shows it. */
  reload(): Promise<void>;
  /** Link following and suggestions for an editor showing `from`. */
  links(from: string): LinkHandler;
  /**
   * The other note that already answers to `alias`, by its name or its aliases, so that
   * two notes never share one; null when it is free.
   */
  aliasOwner?(alias: string, from: string): string | null;
  /** The novel's own calendar, for its dates; null when it uses ours. */
  calendar?(): CalendarSettings | null;
  /** A URL to show a picture embedded in `from`, read once per file; null when it is not found. */
  imageUrl?(target: string, wiki: boolean, from: string): Promise<string | null>;
}

const KEY = Symbol("navigator");

export function provideNavigator(navigator: Navigator) {
  setContext(KEY, navigator);
}

/** The workspace's navigator, or null outside a workspace (as in tests). */
export function navigator(): Navigator | null {
  return getContext<Navigator | undefined>(KEY) ?? null;
}
