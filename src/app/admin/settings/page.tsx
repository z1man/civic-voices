import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { NoAccess } from "@/modules/admin/components/no-access";
import { AnnouncementForm } from "@/modules/admin/components/settings/announcement-form";
import { SettingSwitch, type SwitchKey } from "@/modules/admin/components/settings/setting-switch";
import { getSettingChanges, type SettingChange } from "@/modules/admin/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Settings" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/settings")!;

const SWITCHES: { key: SwitchKey; title: string; description: string; onLabel: string; offLabel: string }[] = [
  {
    key: "registrationOpen",
    title: "Sign-ups with invite codes",
    description: "When paused, nobody can create an account — even with a valid invite code. Handy between terms.",
    onLabel: "Open",
    offLabel: "Paused",
  },
  {
    key: "premoderation",
    title: "Pre-moderation",
    description:
      "New posts from members and alumni wait in the moderation queue until a leader or the advisor approves them. Posts flagged by the word filter always wait.",
    onLabel: "On — posts wait for approval",
    offLabel: "Off — clean posts go live",
  },
  {
    key: "leaderboardsEnabled",
    title: "Leaderboards",
    description: "Shows opt-in leaderboards in the hub and games. Only members who turn on “Show me on club leaderboards” are ever listed.",
    onLabel: "On for members who opt in",
    offLabel: "Hidden for everyone",
  },
];

function ChangedBy({ change }: { change?: SettingChange }) {
  if (!change?.updatedBy) return <span>Default setting</span>;
  return (
    <span>
      Changed <RelativeTime date={change.updatedAt} /> by {change.updatedBy}
    </span>
  );
}

export default async function SettingsPage() {
  const viewer = await requireUser();
  if (!can(viewer, "settings.manage")) return <NoAccess item={nav} />;

  const [settings, changes] = await Promise.all([getSettings(), getSettingChanges(viewer)]);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Club-wide switches and the announcement banner. Every change is saved right away and recorded in the audit log."
        emoji={nav.emoji}
        tone={nav.tone}
      />

      <Section
        id="announcement"
        title="Announcement banner"
        description="A short message at the top of every members page — meeting changes, celebrations, reminders."
        actions={
          <p className="text-xs text-muted-foreground">
            <ChangedBy change={changes.announcement} />
          </p>
        }
      >
        <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
          <AnnouncementForm current={settings.announcement} />
        </div>
      </Section>

      <Section id="switches" className="mt-12" title="Club switches" description="These take effect immediately for everyone.">
        <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          {SWITCHES.map((item) => (
            <SettingSwitch
              key={item.key}
              settingKey={item.key}
              value={settings[item.key]}
              title={item.title}
              description={item.description}
              onLabel={item.onLabel}
              offLabel={item.offLabel}
              meta={<ChangedBy change={changes[item.key]} />}
            />
          ))}
        </div>
      </Section>
    </>
  );
}
