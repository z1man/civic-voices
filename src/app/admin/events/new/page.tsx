import type { Metadata } from "next";
import { Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { clubDayKey } from "@/lib/time";
import { NoAccess } from "@/modules/admin/components/no-access";
import { canPublishPublicly } from "@/modules/events/access";
import { EventForm } from "@/modules/events/components/staff/event-form";
import { getIdea } from "@/modules/events/queries";
import { newEventValues } from "@/modules/events/validation";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "New event" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/events")!;

/** A new draft, from scratch or from a member's idea (`?idea=<id>`). */
export default async function NewEventPage({ searchParams }: PageProps<"/admin/events/new">) {
  const viewer = await requireUser();
  if (!can(viewer, "events.manage")) return <NoAccess item={nav} />;
  const { idea: ideaId } = await searchParams;
  const found = typeof ideaId === "string" ? await getIdea(viewer, ideaId) : null;
  const idea = found?.status === "published" && found.outcome === "open" ? found : null;

  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Events", href: "/admin/events" }, { label: "New event" }]}
        title="New event"
        description="It starts as a draft that only organizers can see. You publish it when it's ready."
        emoji={nav.emoji}
        tone={nav.tone}
      />
      {ideaId && (
        <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3.5 text-sm ring-1 ring-sun/40">
          <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
          <p className="min-w-0 break-words">
            {idea ? (
              <>
                <span className="font-semibold">Starting from {idea.author.displayName}&apos;s idea.</span> When you save the draft, the idea is marked as planned and they get a
                notification. When you publish, everyone who voted for it hears about it.
              </>
            ) : (
              <>
                <span className="font-semibold">That idea can&apos;t be planned anymore.</span> It may already have an answer, or it was removed. You can still add an event here.
              </>
            )}
          </p>
        </div>
      )}
      {/* A different idea, or none, is a different form: text must never stay behind without the idea it came from. */}
      <EventForm
        key={idea?.id ?? "new"}
        initial={newEventValues(idea)}
        ideaId={idea?.id}
        canPublishPublicly={canPublishPublicly(viewer)}
        today={clubDayKey(new Date())}
      />
    </>
  );
}
