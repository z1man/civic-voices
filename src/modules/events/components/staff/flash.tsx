"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

function Message() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const deleted = params.get("deleted") === "1";
  const shown = useRef(false);

  useEffect(() => {
    if (!deleted) {
      shown.current = false;
      return;
    }
    if (shown.current) return;
    shown.current = true;
    toast.success("The draft is deleted.");
    const rest = new URLSearchParams(params.toString());
    rest.delete("deleted");
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
  }, [deleted, params, pathname, router]);

  return null;
}

/** One toast after deleting a draft, which leads back to the list (`?deleted=1`); the flag then leaves the address. */
export function EventsFlash() {
  return (
    <Suspense fallback={null}>
      <Message />
    </Suspense>
  );
}
