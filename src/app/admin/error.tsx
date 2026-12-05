"use client";

import { RouteError } from "@/components/app/route-error";

/** Friendly error boundary for admin pages (the console shell stays usable). */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} backHref="/admin" backLabel="Back to the console" />;
}
