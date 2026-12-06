import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FeedbackForm } from "@/modules/feedback/components/feedback-form";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/modules/feedback/constants";
import { sanitizePagePath } from "@/modules/feedback/service";

export const metadata: Metadata = { title: "New feedback" };

export default async function Page({ searchParams }: PageProps<"/feedback/new">) {
  const user = await requireUser();
  const query = await searchParams;
  const from = typeof query.from === "string" ? sanitizePagePath(query.from) : null;
  const kind = typeof query.kind === "string" && (FEEDBACK_KINDS as readonly string[]).includes(query.kind) ? (query.kind as FeedbackKind) : "bug";
  return (
    <>
      <PageHeader
        eyebrow="Feedback"
        title="Send feedback"
        description="Something broken, confusing, or missing? Tell the team. Every message gets read."
        emoji="thought-balloon"
        tone="berry"
        breadcrumb={[{ label: "Feedback", href: "/feedback" }, { label: "New" }]}
        size="compact"
      />
      <div className="max-w-3xl">
        {can(user, "feedback.submit") ? (
          <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
            <FeedbackForm pagePath={from} defaultKind={kind} />
          </div>
        ) : (
          <div className="rounded-xl bg-sun-soft p-5 text-sm text-sun-ink">
            <p>You can send feedback once the club advisor confirms your parent&apos;s permission. Until then, a club leader can pass your idea along!</p>
            <Button asChild variant="outline" className="mt-4"><Link href="/feedback/updates">See what&apos;s new</Link></Button>
          </div>
        )}
      </div>
    </>
  );
}
