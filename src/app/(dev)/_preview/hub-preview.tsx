import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { PREVIEW_PEOPLE } from "@/app/(dev)/_preview/data";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressRing } from "@/components/shared/progress-ring";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ToneTile } from "@/components/shared/tone-tile";
import { UserAvatar } from "@/components/shared/user-avatar";
import { UserChip } from "@/components/shared/user-chip";
import { XpBar } from "@/components/shared/xp-bar";
import { Button } from "@/components/ui/button";
import { APP_NAV } from "@/modules/registry";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

/** A realistic hub page assembled only from shared components (dev preview). */
export function HubPreview({ name }: { name: string }) {
  const play = APP_NAV.filter((i) => i.group === "play");
  const learn = APP_NAV.filter((i) => i.group === "learn").slice(0, 3);
  const threads = [
    { id: "t1", title: "Ideas for the Bellevue park cleanup", excerpt: "Who wants to plan a Saturday morning cleanup? I made a checklist…", author: PREVIEW_PEOPLE[0], at: hoursAgo(2), status: "published" as const },
    { id: "t2", title: "Tips for calming nerves before a speech", excerpt: "Box breathing helped me a lot. What works for you?", author: PREVIEW_PEOPLE[1], at: hoursAgo(9), status: "published" as const },
    { id: "t3", title: "My draft op-ed on bike lanes", excerpt: "Would love kind feedback on the opening paragraph.", author: PREVIEW_PEOPLE[2], at: hoursAgo(30), status: "pending" as const },
  ];

  return (
    <>
      <PageHeader
        size="hero"
        chapter={{ number: 1, label: "Welcome back" }}
        title={
          <>
            Good to see you, <Highlight animate>{name}</Highlight>
          </>
        }
        description="Your next meeting, what's new in the club, and where you left off."
        emoji="waving-hand"
        tone="sun"
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/meetings">Meetings</Link>
            </Button>
            <Button asChild>
              <Link href="/forum">
                <Plus aria-hidden data-icon="inline-start" />
                New thread
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Next meeting" value="Tue 4:20" emoji="calendar" tone="coral" hint="Agenda posted" href="/meetings" />
        <StatCard label="Lessons done" value={12} emoji="books" tone="teal" hint="3 this week" />
        <StatCard label="Speeches" value={4} emoji="microphone" tone="grape" hint="Last one 2 weeks ago" />
        <StatCard label="Level" value={3} emoji="glowing-star" tone="sun">
          <XpBar xp={420} size="sm" showLabels={false} />
        </StatCard>
      </div>

      <Section
        className="mt-12"
        chapter={{ number: 2, label: "Keep learning", tone: "teal" }}
        title="Pick up where you left off"
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/learn">
              All courses <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-3">
          {learn.map((item, i) => (
            <ToneTile key={item.href} item={item} meta={["2 of 5 lessons", "Daily challenge ready", "Next session Tuesday"][i]} />
          ))}
        </div>
      </Section>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <Section chapter={{ number: 3, label: "Community" }} title="Fresh in the forum">
          <DataList aria-label="Recent threads">
            {threads.map((t) => (
              <DataListItem
                key={t.id}
                href="/forum"
                title={t.title}
                description={t.excerpt}
                leading={<UserAvatar avatar={t.author.avatar} size="md" />}
                meta={
                  <>
                    <UserChip user={t.author} size="xs" showUsername={false} />
                    <span aria-hidden>·</span>
                    <RelativeTime date={t.at} />
                  </>
                }
                trailing={t.status !== "published" ? <StatusBadge status={t.status} /> : <span className="text-xs text-muted-foreground tabular-nums">4 replies</span>}
              />
            ))}
          </DataList>
        </Section>
        <Section chapter={{ number: 4, label: "Club goal", tone: "leaf" }} title="Spring service hours">
          <div className="flex items-center gap-5 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <ProgressRing value={68} size={96} thickness={9} tone="leaf" label="Club service goal progress">
              <span className="font-display text-xl">68%</span>
            </ProgressRing>
            <div>
              <p className="font-display text-lg font-semibold">136 of 200 hours</p>
              <p className="text-sm text-muted-foreground">Together we&apos;re almost there — every hour counts.</p>
            </div>
          </div>
          <EmptyState
            className="mt-4"
            size="sm"
            emoji="trophy"
            tone="sun"
            level={3}
            title="No new badges this week"
            description="Finish a lesson or log a speech to earn your next one."
          />
        </Section>
      </div>

      <Section className="mt-12" chapter={{ number: 5, label: "Play", tone: "grape" }} title="Take a break">
        <div className="grid gap-4 sm:grid-cols-3">
          {play.map((item) => (
            <ToneTile key={item.href} item={item} size="sm" badge={item.module === "arcade" ? "New" : undefined} />
          ))}
        </div>
      </Section>
    </>
  );
}
