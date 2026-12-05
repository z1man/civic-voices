import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import type { NavItem } from "@/modules/registry";

/**
 * Shown when a signed-in leader opens an advisor-only console page (e.g. from an old link).
 * The nav already hides these pages; no data is loaded for this state.
 */
export function NoAccess({ item }: { item?: Pick<NavItem, "label" | "description" | "emoji" | "tone"> }) {
  return (
    <>
      <PageHeader title={item?.label ?? "Advisor only"} description={item?.description} emoji={item?.emoji} tone={item?.tone ?? "ink"} />
      <EmptyState
        icon={Lock}
        tone="ink"
        title="This page is for the club advisor"
        description="Student leaders can moderate posts and handle reports. Members, invites, settings, and the audit log are managed by the advisor."
        action={
          <Button asChild variant="outline">
            <Link href="/admin">
              <ArrowLeft aria-hidden data-icon="inline-start" />
              Back to the console
            </Link>
          </Button>
        }
      />
    </>
  );
}
