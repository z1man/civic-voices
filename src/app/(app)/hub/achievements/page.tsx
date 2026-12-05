import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { BADGES } from "@/lib/badges/catalog";
import {
  AchievementsSummary,
  BadgeCatalog,
  ClubGoalsPlaceholder,
  LevelLadder,
  XpGuide,
  XpHistory,
} from "@/modules/hub/components/achievements";
import { GuestNote } from "@/modules/hub/components/rail-cards";
import { getAchievements } from "@/modules/hub/queries";
import { badgeStatuses, groupBadges, groupByClubDay, levelLadder } from "@/modules/hub/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Achievements" };

const nav = APP_NAV.find((item) => item.href === "/hub/achievements")!;

export default async function AchievementsPage() {
  const user = await requireUser();
  const data = await getAchievements(user);
  const earns = can(user, "rewards.earn");
  const statuses = badgeStatuses(data.badges, data.stats);
  let chapter = 0;

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Badges you've earned, how levels work, and your private XP history."
        emoji={nav.emoji}
        tone={nav.tone}
      />

      {earns ? <AchievementsSummary stats={data.stats} earned={data.badges.length} total={BADGES.length} /> : <GuestNote showLink={false} />}

      <Section
        id="badges"
        className="mt-12"
        chapter={{ number: ++chapter, label: "Badges", tone: "sun" }}
        title="Badge collection"
        description={
          earns
            ? "Badges celebrate milestones all over the club. Locked ones show how to earn them."
            : "Here's what members can earn. Badges are saved for student members."
        }
      >
        <BadgeCatalog groups={groupBadges(statuses)} />
      </Section>

      <Section id="levels" className="mt-14" chapter={{ number: ++chapter, label: "Levels", tone: "coral" }} title="How levels work">
        <div className="grid gap-10 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <LevelLadder steps={levelLadder(data.stats.xp)} xp={data.stats.xp} />
          <div>
            <h3 className="mb-3 font-display text-lg font-semibold tracking-tight">Ways to earn XP</h3>
            <XpGuide />
          </div>
        </div>
      </Section>

      {earns && (
        <Section
          id="xp-history"
          className="mt-14"
          chapter={{ number: ++chapter, label: "History", tone: "teal" }}
          title="Your XP history"
          description={
            <span className="inline-flex items-center gap-1.5">
              <Lock aria-hidden className="size-3.5" />
              Only you can see this.
            </span>
          }
        >
          <XpHistory groups={groupByClubDay(data.history)} truncated={data.historyTruncated} />
        </Section>
      )}

      <Section id="club-goals" className="mt-14" chapter={{ number: ++chapter, label: "Together", tone: "leaf" }} title="Club goals">
        <ClubGoalsPlaceholder />
      </Section>
    </>
  );
}
