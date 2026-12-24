"use client";

import { RouteError } from "@/components/app/route-error";

/** Keeps the class header and tabs usable when one page fails. */
export default function ClassError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} backHref="/classes" backLabel="Back to classes" />;
}