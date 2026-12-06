"use client";

import { RouteError } from "@/components/app/route-error";

export default function LiveError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} retry={reset} backHref="/live" backLabel="Back to Live Quiz" />;
}
