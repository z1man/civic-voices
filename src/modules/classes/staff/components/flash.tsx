"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { FLASH_MESSAGES } from "../constants";

function Message() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const shown = useRef<string | null>(null);

  useEffect(() => {
    const key = params.get("done");
    if (!key || !(key in FLASH_MESSAGES) || shown.current === `${pathname}?${key}`) return;
    shown.current = `${pathname}?${key}`;
    toast.success(FLASH_MESSAGES[key as keyof typeof FLASH_MESSAGES]);
    const rest = new URLSearchParams(params.toString());
    rest.delete("done");
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return null;
}

/** One toast after an action that left a deleted page (`?done=session-deleted`); the flag then leaves the address. */
export function Flash() {
  return (
    <Suspense fallback={null}>
      <Message />
    </Suspense>
  );
}
