import "server-only";
import { contentVersion } from "@/lib/moderation/version";

/**
 * Fingerprints of exactly what a moderator reads. The moderation queue and the approve buttons on the reading page
 * both use these, so "Approve" is refused when the text changed after the moderator opened it.
 */

/** The version id already freezes title and body, but the same version can go out again with another question. */
export function shareFingerprint(piece: { title: string; body: string; focus: string }): string {
  return contentVersion(piece.title, piece.body, piece.focus);
}

export function reviewFingerprint(review: { glow: string; grow: string; question: string }): string {
  return contentVersion(review.glow, review.grow, review.question);
}
