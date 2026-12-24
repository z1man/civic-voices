"use client";

/** The piece whose page is about to change from editor to finished view, or back. */
let expecting: string | null = null;

/** Finishing and reopening swap the whole page, so the button that was pressed is gone. Call this right before. */
export function moveFocusWith(draftId: string): void {
  expecting = draftId;
}

/** The new view asks once, when it appears, if the keyboard focus should come to it. */
export function claimFocus(draftId: string): boolean {
  if (expecting !== draftId) return false;
  expecting = null;
  return true;
}
