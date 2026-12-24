"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { TabNav, type TabNavItem } from "@/components/shared/tab-nav";

/** The tabs of one class. On a phone they scroll sideways, so the current one is brought into view. */
export function ClassTabs({ label, items }: { label: string; items: TabNavItem[] }) {
  const pathname = usePathname();
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tab = wrapper.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const list = tab?.closest("ul");
    if (tab && list) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div ref={wrapper}>
      <TabNav label={label} items={items} className="mb-6 sm:mb-8" />
    </div>
  );
}
