<script lang="ts" module>
  import type { IconName } from "./icons";

  /** The default emoji of the kinds of card, drawn as line icons like the rest of Dante. */
  const LINE: Record<string, IconName> = {
    "👤": "person",
    "👥": "people",
    "📍": "place",
    "🗝": "key",
    "🗝️": "key",
    "📅": "calendar",
    "🧵": "thread",
  };
</script>

<script lang="ts">
  import Icon from "./Icon.svelte";

  // A kind of card of the Story Bible: its line icon, or the emoji the writer chose.
  let { icon, size = 16 }: { icon: string | undefined; size?: number } = $props();
  const line = $derived(icon ? LINE[icon.trim()] : undefined);
</script>

{#if line}<Icon name={line} {size} />{:else}<span class="emoji">{icon || "◆"}</span>{/if}
