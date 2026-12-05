"use client";

import { RouteError } from "@/components/app/route-error";

/** Friendly error boundary for members-area pages (the shell stays usable). */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} />;
}
