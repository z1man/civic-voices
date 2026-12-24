"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False in the page as the server sent it, until React has taken over. React can't see what someone types before that
 * and puts the old text back, so on a slow computer the first words would vanish. Writing fields stay `inert` until then.
 */
export function useReady(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
