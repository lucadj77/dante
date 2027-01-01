/** What the columns of the presences are. */
export const PRESENCE_LEVELS = ["scene", "chapter", "part", "book"] as const;
export type PresenceLevel = (typeof PRESENCE_LEVELS)[number];
