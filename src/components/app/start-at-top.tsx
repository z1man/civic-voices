"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

/** Next doesn't scroll when the beginning of the new page is in view already, about this far from the top. */
const ALMOST_TOP = 100;

/**
 * Starts a new page at its very top. After a click far down on a long page, the loading placeholder of the next one is
 * shorter, and the page stays a few pixels scrolled. The browser takes that for someone who reads the end of the page: it
 * keeps the end in view when the content arrives, and the beginning is out of sight. Renders nothing.
 */
export function StartAtTop() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    if (window.scrollY > 0 && window.scrollY < ALMOST_TOP && !window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
