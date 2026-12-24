import type { AccountHook } from "@/lib/auth/account-hooks";
import { accountHook as announcements } from "./announcements/account-hook";
import { accountHook as events } from "./events/account-hook";

/** Modules that react when the advisor changes a role, pauses, unpauses or deletes an account. */
export const ACCOUNT_HOOKS: readonly AccountHook[] = [announcements, events];
