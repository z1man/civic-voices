"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

const MESSAGES: Record<string, string> = {
  joined: "You're in! Here's what's coming up in your class.",
  left: "You left the class. Your work stays with it, in case you come back.",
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

/** One-time message after joining or leaving a class (`?joined=1`, `?left=1`); the flag then leaves the address. */
export function ClassesFlash() {
  return (
    <Suspense fallback={null}>
      <Flash />
    </Suspense>
  );
}
