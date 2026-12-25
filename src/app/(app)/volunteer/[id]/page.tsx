import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Archive, BadgeCheck, Building2, CalendarCheck, Globe, Info, MapPin, Pencil, Plus, Users } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { CategoryPill, Pill } from "@/modules/volunteer/components/badges";
import { ExternalLink } from "@/modules/volunteer/components/external-link";
import { GuardianNotice } from "@/modules/volunteer/components/guardian-notice";
import { OpportunityCard } from "@/modules/volunteer/components/opportunity-card";
import { CATEGORY_META } from "@/modules/volunteer/constants";
import { getMyOpportunityHours, getOpportunity, listRelatedOpportunities } from "@/modules/volunteer/queries";
import { ageSummary, formatHours, formatVerified, hostLabel } from "@/modules/volunteer/service";

export async function generateMetadata({ params }: PageProps<"/volunteer/[id]">): Promise<Metadata> {
  const [{ id }, viewer] = await Promise.all([params, getCurrentUser()]);
  const listing = viewer ? await getOpportunity(viewer, id) : null;
  return { title: listing ? `${listing.title} · Volunteer` : "Volunteer opportunity" };
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="mt-0.5 shrink-0">
        <Icon aria-hidden className="size-4 text-muted-foreground" />
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0">
        <span aria-hidden className="block text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{label}</span>
        <span className="mt-0.5 block leading-relaxed">{children}</span>
      </dd>
    </div>
  );
}

export default async function OpportunityPage({ params }: PageProps<"/volunteer/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const listing = await getOpportunity(user, id);
  if (!listing) notFound();
  const canLog = can(user, "rewards.earn");
  const staff = can(user, "volunteer.approve");
  const [related, mine] = await Promise.all([
    listing.active ? listRelatedOpportunities(listing, 3) : Promise.resolve([]),
    canLog ? getMyOpportunityHours(user.id, listing.id) : Promise.resolve(null),
  ]);
  const meta = CATEGORY_META[listing.category];
  const host = hostLabel(listing.url);
  const ages = ageSummary(listing);
  const logHref = `/volunteer/hours?opportunity=${encodeURIComponent(listing.id)}#log-hours`;

  return (
    <>
      <PageHeader
        eyebrow={listing.org}
        title={listing.title}
        emoji={meta.emoji}
        tone={meta.tone}
        breadcrumb={[{ label: "Volunteer", href: "/volunteer" }, { label: listing.title }]}
        actions={
          <>
            <ExternalLink href={listing.url} className={buttonVariants({ size: "lg" })}>
              Visit {host}
            </ExternalLink>
            {canLog && listing.active && (
              <Button asChild size="lg" variant="outline">
                <Link href={logHref}>
                  <Plus aria-hidden data-icon="inline-start" />
                  Log hours here
                </Link>
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <CategoryPill category={listing.category} />
          <Pill tone="leaf">
            <BadgeCheck aria-hidden className="size-3.5" />
            Verified {formatVerified(listing.verifiedAt)}
          </Pill>
          {ages && (
            <Pill tone="ink">
              <Users aria-hidden className="size-3.5" />
              {ages}
            </Pill>
          )}
          {!listing.active && (
            <Pill tone="coral">
              <Archive aria-hidden className="size-3.5" />
              Archived — members can&apos;t see it
            </Pill>
          )}
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
        <div className="min-w-0 space-y-10">
          <Section id="about" title="About this opportunity">
            <p className="max-w-prose text-base leading-relaxed sm:text-[1.0625rem]">{listing.description}</p>
            <p className="mt-4 text-sm text-muted-foreground">
              The website button opens {host} in a new tab — you&apos;ll be leaving Civic Voices for the organization&apos;s own site.
            </p>
          </Section>

          {listing.notes && (
            <Section id="good-to-know" title="Good to know">
              <div className="flex gap-3 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
                <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-ink" />
                <p className="max-w-prose leading-relaxed">{listing.notes}</p>
              </div>
            </Section>
          )}

          <GuardianNotice />
        </div>

        <aside className="grid h-fit gap-4" aria-label="Details">
          <section aria-labelledby="facts-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id="facts-title" className="font-display text-lg font-semibold">At a glance</h2>
            <dl className="mt-4 grid gap-4 text-sm">
              <Fact icon={Building2} label="Organization">{listing.org}</Fact>
              <Fact icon={Users} label="Who can join">
                {listing.ageRequirement}
                {listing.withAdultUnder !== null && (
                  <span className="mt-1 block text-muted-foreground">Under {listing.withAdultUnder}? Come with a parent, guardian or other adult.</span>
                )}
              </Fact>
              <Fact icon={MapPin} label="Where">{listing.location}</Fact>
              <Fact icon={Globe} label="Official page">
                <ExternalLink
                  href={listing.url}
                  className="inline-flex items-center gap-1 rounded-sm font-medium break-all text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {host}
                </ExternalLink>
              </Fact>
              <Fact icon={CalendarCheck} label="Last checked">
                {formatVerified(listing.verifiedAt)} on the organization&apos;s website
              </Fact>
            </dl>
          </section>

          {mine && (
            <section aria-labelledby="mine-title" className="relative overflow-hidden rounded-xl bg-leaf-soft/70 p-5 ring-1 ring-leaf/30">
              <Emoji name="handshake" size={36} decorative className="absolute top-4 right-4" />
              <h2 id="mine-title" className="pr-10 font-display text-lg font-semibold">Your hours here</h2>
              {mine.entries > 0 ? (
                <p className="mt-2 text-sm">
                  <span className="font-display text-2xl font-semibold tabular-nums">{formatHours(mine.approvedHours)}</span> approved
                  {mine.pendingHours > 0 && <span className="text-muted-foreground"> · {formatHours(mine.pendingHours)} waiting for review</span>}
                </p>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">After you volunteer, log your time so the club advisor can approve it. Your log stays private.</p>
              )}
              {listing.active && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href={logHref}>
                      <Plus aria-hidden data-icon="inline-start" />
                      Log hours
                    </Link>
                  </Button>
                  {mine.entries > 0 && (
                    <Button asChild size="sm" variant="ghost">
                      <Link href="/volunteer/hours">My log</Link>
                    </Button>
                  )}
                </div>
              )}
            </section>
          )}

          {staff && (
            <section aria-labelledby="staff-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <h2 id="staff-title" className="font-display text-lg font-semibold">Advisor tools</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {listing.source === "content" ? "This listing came with the site." : "Added by staff."}
                {listing.source === "content" && listing.editedAt ? " It was changed here." : ""}
              </p>
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link href={`/admin/volunteer/opportunities/${encodeURIComponent(listing.id)}`}>
                  <Pencil aria-hidden data-icon="inline-start" />
                  Edit listing
                </Link>
              </Button>
            </section>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <Section id="more" title="More ways to help" className="mt-14">
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {related.map((item) => (
              <li key={item.id} className="flex">
                <OpportunityCard listing={item} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
