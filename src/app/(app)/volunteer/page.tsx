import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks, Plus, Printer } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { APP_NAV } from "@/modules/registry";
import { GuardianNotice } from "@/modules/volunteer/components/guardian-notice";
import { ImpactBand } from "@/modules/volunteer/components/impact-band";
import { OpportunityCard } from "@/modules/volunteer/components/opportunity-card";
import { AGE_FILTERS, CATEGORY_META, OPPORTUNITY_CATEGORIES } from "@/modules/volunteer/constants";
import { getClubImpact, getVolunteerSummary, listOpportunities } from "@/modules/volunteer/queries";
import { parseAge, parseCategory } from "@/modules/volunteer/service";

export const metadata: Metadata = { title: "Volunteer" };

const nav = APP_NAV.find((item) => item.href === "/volunteer")!;

function filterHref(category: string | null, age: number | null) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (age !== null) params.set("age", String(age));
  const query = params.toString();
  return query ? `/volunteer?${query}` : "/volunteer";
}

function plural(count: number, word: string, many = `${word}s`) {
  return `${count} ${count === 1 ? word : many}`;
}

export default async function VolunteerPage({ searchParams }: PageProps<"/volunteer">) {
  const user = await requireUser();
  const query = await searchParams;
  const category = parseCategory(query.category);
  const age = parseAge(query.age);
  const canLog = can(user, "rewards.earn");
  const [browse, impact, mine] = await Promise.all([
    listOpportunities({ category, age }),
    getClubImpact(),
    canLog ? getVolunteerSummary(user.id) : Promise.resolve(null),
  ]);
  const filtered = category !== null || age !== null;
  const where = [age !== null ? `open at age ${age}` : null, category ? `in ${CATEGORY_META[category].label}` : null].filter(Boolean).join(" ");
  const resultLabel = `${plural(browse.items.length, "opportunity", "opportunities")}${where ? ` ${where}` : ""}${
    browse.checkFirst.length ? ` · ${browse.checkFirst.length} more to check first` : ""
  }`;

  return (
    <>
      <PageHeader
        eyebrow="Volunteer · Bellevue & the Eastside"
        title={
          <>
            Find a way to <Highlight variant="underline" tone="leaf">help</Highlight>
          </>
        }
        description="Verified, youth-friendly opportunities near school and home — plus a private log of your service hours for the club advisor to approve."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          canLog ? (
            <>
              <Button asChild variant="outline">
                <Link href="/volunteer/hours">
                  <ListChecks aria-hidden data-icon="inline-start" />
                  My hours
                </Link>
              </Button>
              <Button asChild>
                <Link href="/volunteer/hours#log-hours">
                  <Plus aria-hidden data-icon="inline-start" />
                  Log hours
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />

      <ImpactBand impact={impact} mine={mine ? { approvedHours: mine.approvedHours, pendingCount: mine.pendingCount } : null} />
      <GuardianNotice className="mt-5" />

      <Section
        id="opportunities"
        title="Verified opportunities"
        description="Each listing was checked on the organization's own website. Details change, so confirm dates and requirements on their page."
        className="mt-12"
      >
        <div className="mb-5 grid gap-2.5">
          <FilterChips
            label="Filter by category"
            chips={[
              { label: "All", href: filterHref(null, age), active: category === null, count: browse.categoryCounts.all },
              ...OPPORTUNITY_CATEGORIES.map((option) => ({
                label: CATEGORY_META[option].label,
                href: filterHref(option, age),
                active: category === option,
                count: browse.categoryCounts[option],
              })),
            ]}
          />
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="shrink-0 text-sm font-medium text-muted-foreground">Your age</span>
            <FilterChips
              label="Filter by your age"
              className="min-w-0"
              chips={[
                { label: "Any age", href: filterHref(category, null), active: age === null },
                ...AGE_FILTERS.map((option) => ({ label: String(option), href: filterHref(category, option), active: age === option })),
              ]}
            />
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {resultLabel}
          </p>
          {filtered && (
            <Link href="/volunteer" scroll={false} className="rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              Clear filters
            </Link>
          )}
        </div>

        {browse.items.length > 0 ? (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {browse.items.map((listing) => (
              <li key={listing.id} className="flex">
                <OpportunityCard listing={listing} age={age} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            size={browse.checkFirst.length ? "sm" : "md"}
            emoji="compass"
            tone="leaf"
            level={3}
            title={browse.checkFirst.length ? `No listings post an age range that fits ${age}` : "Nothing matches yet"}
            description={
              browse.checkFirst.length
                ? "The opportunities below don't list ages, so ask them first."
                : "Try another category or age. New listings appear as the club advisor verifies them."
            }
            action={
              filtered && !browse.checkFirst.length ? (
                <Button asChild variant="outline">
                  <Link href="/volunteer" scroll={false}>Show all opportunities</Link>
                </Button>
              ) : undefined
            }
          />
        )}

        {browse.checkFirst.length > 0 && (
          <Section
            id="check-first"
            level={3}
            title="Ages not posted — check first"
            description="These organizations don't list an age requirement online. Ask them, with a parent or guardian, before you plan to go."
            className="mt-10"
          >
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {browse.checkFirst.map((listing) => (
                <li key={listing.id} className="flex">
                  <OpportunityCard listing={listing} age={age} headingLevel={3} />
                </li>
              ))}
            </ul>
          </Section>
        )}
      </Section>

      <div className="mt-12 flex flex-col gap-4 rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl">
          Know a great opportunity for students? Tell the club advisor — listings are added after someone checks the organization&apos;s own
          website. Ages shown on cards are a quick guide; the organization&apos;s page has the final word.
        </p>
        {mine && mine.approvedCount > 0 && (
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/volunteer/summary">
              <Printer aria-hidden data-icon="inline-start" />
              My service record
            </Link>
          </Button>
        )}
      </div>
    </>
  );
}
