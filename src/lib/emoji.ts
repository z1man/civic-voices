/**
 * Fluent Emoji 3D helpers (client-safe). Images: Microsoft Fluent Emoji 3D, MIT License — see
 * public/emoji/LICENSE.txt. Render them with `<Emoji name="carrot" />` from `@/components/shared/emoji`.
 */
import { EMOJI, type EmojiAsset, type EmojiName } from "./emoji-manifest";

export { EMOJI, EMOJI_GROUPS } from "./emoji-manifest";
export type { EmojiAsset, EmojiName } from "./emoji-manifest";

export function isEmojiName(value: unknown): value is EmojiName {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(EMOJI, value);
}

/** The manifest entry for a key, or null when the key is unknown. */
export function getEmoji(name: string | null | undefined): EmojiAsset | null {
  return isEmojiName(name) ? EMOJI[name] : null;
}
