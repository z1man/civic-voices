"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { celebrate } from "@/components/shared/celebrate";

const MESSAGES: Record<string, { text: string; celebrate?: boolean }> = {
  submitted: { text: "Sent for review! We'll let you know when a reviewer replies.", celebrate: true },
  saved: { text: "Draft saved." },
  edited: { text: "Changes are live on the blog." },
  takendown: { text: "Taken down, as the writer asked. It's their private draft again." },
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
    const message = MESSAGES[key];
    toast.success(message.text);
    if (message.celebrate) void celebrate("stars");
    const next = new URLSearchParams(params.toString());
    next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return null;
}

/**
 * One-time confirmation after a redirect (`?submitted=1`, `?saved=1`, `?edited=1`, `?takendown=1`): a toast (and a
 * small celebration for submissions), then the flag is removed from the URL.
 */
export function BlogFlash() {
  return (
    <Suspense fallback={null}>
      <Flash />
    </Suspense>
  );
}
