"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

const MESSAGES: Record<string, string> = {
  deleted: "Special meeting deleted. It's off the schedule and the calendar feed.",
};

function Flash() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const key = Object.keys(MESSAGES).find((name) => params.get(name) === "1");
    if (!key || handled.current === `${pathname}?${key}`) return;
    handled.current = `${pathname}?${key}`;
    toast.success(MESSAGES[key]);
    const next = new URLSearchParams(params.toString());
    next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return null;
}

/** One-time toast after a redirect from a meetings action (`?deleted=1`); the flag is then removed from the URL. */
export function MeetingsFlash() {
  return (
    <Suspense fallback={null}>
      <Flash />
    </Suspense>
  );
}
