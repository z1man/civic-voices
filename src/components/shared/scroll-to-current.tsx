"use client";

import { useEffect, useRef } from "react";

/**
 * Inside a `<nav>` whose links scroll sideways on phones: brings the link marked `aria-current` into view, without
 * moving the page. `current` is the current link's address, so it runs again when the choice changes.
 */
export function ScrollToCurrent({ current }: { current: string | undefined }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const nav = ref.current?.closest("nav");
    const link = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !link) return;
    let row: HTMLElement | null = link.parentElement;
    while (row && row !== nav && row.scrollWidth <= row.clientWidth) row = row.parentElement;
    if (!row) return;
    const box = row.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.left < box.left || item.right > box.right) row.scrollLeft += item.left - box.left - (box.width - item.width) / 2;
  }, [current]);
  return <span ref={ref} hidden />;
}
