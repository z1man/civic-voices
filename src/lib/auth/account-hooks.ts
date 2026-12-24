/**
 * What modules do when an account changes: give a freed spot to the next person, take back a scheduled announcement.
 * Each module exports `accountHook` from `src/modules/<id>/account-hook.ts`, registered in `src/modules/account-hooks.ts`.
 * Hooks run after the change itself; one that fails is logged and never undoes a pause or a deletion.
 */
export type AccountChange = { userId: string; /** The advisor who made the change. */ actorId: string; now: Date };

export type AccountHook = {
  /** Module id, for logs. */
  module: string;
  /** The role or the parental consent changed, or the account was paused or unpaused. Reload it to see what it may do now. */
  changed?(change: AccountChange): Promise<void>;
  /** Called while the account still exists. The returned function runs once it is deleted. */
  deleting?(change: AccountChange): Promise<(() => Promise<void>) | undefined>;
};
