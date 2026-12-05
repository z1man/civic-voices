import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { ThemeSwitcher } from "@/components/shared/theme-toggle";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { HubCard } from "@/modules/hub/components/hub-section";
import { AccountCard, PasswordCard, PrivacyNote } from "@/modules/hub/components/settings-cards";
import { LeaderboardSetting, ProfileForm } from "@/modules/hub/components/settings-forms";
import { getHubSettings } from "@/modules/hub/queries";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = await getHubSettings(user);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your profile, privacy, and preferences."
        emoji="gear"
        tone="ink"
        breadcrumb={[{ label: "My Hub", href: "/hub" }, { label: "Settings" }]}
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-12">
        <div className="min-w-0 space-y-12">
          <Section id="profile" title="Profile" description="How you appear to everyone in the club.">
            <ProfileForm displayName={user.displayName} avatar={user.avatar} />
          </Section>

          <Section id="privacy" title="Privacy" description="Leaderboards are always your choice.">
            <HubCard>
              <LeaderboardSetting
                optIn={settings.leaderboardOptIn}
                enabled={settings.leaderboardsEnabled}
                canEarn={can(user, "rewards.earn")}
              />
            </HubCard>
          </Section>

          <Section id="appearance" title="Appearance" description="Light, dark, or match your device.">
            <HubCard>
              <ThemeSwitcher className="max-w-sm" />
            </HubCard>
          </Section>

          <Section id="password" title="Password">
            <PasswordCard />
          </Section>
        </div>

        <aside aria-label="Account" className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <AccountCard user={user} joinedAt={settings.joinedAt} />
          <PrivacyNote />
        </aside>
      </div>
    </>
  );
}
