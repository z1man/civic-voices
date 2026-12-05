import type { Metadata } from "next";
import Link from "next/link";
import { CirclePause } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { listInvites } from "@/lib/auth/admin";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getSetting } from "@/lib/settings";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { CreateInvite } from "@/modules/admin/components/invites/create-invite-form";
import { InviteList } from "@/modules/admin/components/invites/invite-list";
import { NoAccess } from "@/modules/admin/components/no-access";
import { getSiteOrigin } from "@/modules/admin/queries";
import { parseInviteView } from "@/modules/admin/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Invites" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/invites")!;

export default async function InvitesPage({ searchParams }: PageProps<"/admin/invites">) {
  const viewer = await requireUser();
  if (!can(viewer, "invites.manage")) return <NoAccess item={nav} />;

  const view = parseInviteView(await searchParams);
  const [invites, origin, registrationOpen] = await Promise.all([
    listInvites(viewer, { includeInactive: true, limit: 200 }),
    getSiteOrigin(),
    getSetting("registrationOpen"),
  ]);
  const now = new Date();
  const active = invites.filter((invite) => invite.status === "active");
  const shown = view === "all" ? invites : active;

  return (
    <>
      <PageHeader
        title="Invites"
        description="An invite code is the only way to join. Create one, print the card with its QR code, and hand it to a student — or share one code with a whole group."
        emoji={nav.emoji}
        tone={nav.tone}
      />

      {!registrationOpen && (
        <div
          role="status"
          className="mb-6 flex flex-col gap-3 rounded-xl bg-coral-soft px-4 py-3.5 ring-1 ring-coral/35 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2.5 text-sm text-foreground">
            <CirclePause aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
            <span>
              <strong className="font-semibold">Sign-ups are paused.</strong> Invite codes can&apos;t be used until you reopen sign-ups.
            </span>
          </p>
          <Button asChild size="sm" variant="outline" className="shrink-0 bg-card">
            <Link href="/admin/settings#switches">Open settings</Link>
          </Button>
        </div>
      )}

      <Section id="create" title="Create an invite" description="Takes a few seconds. You'll see the code once here, and it's always on the printed card.">
        <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
          <CreateInvite registrationOpen={registrationOpen} />
        </div>
      </Section>

      <Section
        id="invites"
        className="mt-12"
        title="Invite codes"
        description="Codes are partly hidden so they're safe on a projector — use the eye to show one."
        actions={
          <FilterChips
            label="Which invites"
            chips={[
              { label: "Active", href: "/admin/invites", active: view === "active", count: active.length },
              { label: "All", href: "/admin/invites?show=all", active: view === "all", count: invites.length },
            ]}
          />
        }
      >
        {shown.length > 0 ? (
          <InviteList invites={shown} origin={origin} now={now} />
        ) : (
          <EmptyState
            emoji="ticket"
            tone="sun"
            title={view === "active" ? "No active invites" : "No invites yet"}
            description={
              view === "active" && invites.length > 0
                ? "Every invite has been used, has expired, or was revoked. Create a fresh one above."
                : "Create your first invite above — a single-use code for one student, or a shared code for a group."
            }
            action={
              <Button asChild variant="outline">
                <Link href="#create">Create an invite</Link>
              </Button>
            }
          />
        )}
      </Section>
    </>
  );
}
