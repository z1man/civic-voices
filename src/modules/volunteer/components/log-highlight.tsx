"use client";

import { useEffect, useRef } from "react";
import { celebrate, prefersReducedMotion } from "@/components/shared/celebrate";

/**
 * Brings the entry from a notification link (`?log=<id>`) into view and focuses it; approved entries
 * get a small celebration (skipped with reduced motion).
 */
export function LogHighlight({ targetId, celebrateIt }: { targetId: string; celebrateIt: boolean }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const element = document.getElementById(targetId);
    if (!element) return;
    element.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    element.focus({ preventScroll: true });
    if (celebrateIt) void celebrate("stars", { origin: { x: 0.5, y: 0.4 } });
  }, [targetId, celebrateIt]);
  return null;
}
