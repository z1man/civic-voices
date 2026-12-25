"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useQuietRefresh } from "@/hooks/use-quiet-refresh";

/**
 * For a layout whose header has numbers that other people change (sign-ups, work to grade). A layout isn't rendered
 * again while someone moves between its tabs, so this asks for a fresh one. Otherwise the header would contradict the page.
 */
export function RefreshOnTabChange() {
  const quietRefresh = useQuietRefresh();
  const pathname = usePathname();
  const shown = useRef(pathname);
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    void quietRefresh();
  }, [pathname, quietRefresh]);
  return null;
}
