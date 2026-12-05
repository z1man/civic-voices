"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export type RouteErrorProps = {
  error: unknown;
  retry: () => void;
  backHref?: string;
  backLabel?: string;
};

/** Friendly in-shell error panel for `error.tsx` boundaries (the sidebar/topbar stay usable). */
export function RouteError({ error, retry, backHref = "/hub", backLabel = "Back to My Hub" }: RouteErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <EmptyState
      size="lg"
      variant="card"
      emoji="thinking-face"
      tone="sun"
      level={1}
      title="Hmm, that didn't work"
      description="Something went wrong while loading this page. It's not you — try again, and if it keeps happening, let a club leader know."
      action={
        <Button onClick={() => retry()}>
          <RotateCcw aria-hidden data-icon="inline-start" />
          Try again
        </Button>
      }
      secondaryAction={
        <Button asChild variant="outline">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      }
    >
      {digest && <span className="font-mono text-xs">Error reference: {digest}</span>}
    </EmptyState>
  );
}
