import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RoleBadge } from "@/components/shared/role-badge";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { PausedNote, PrivateProgress, ProfileBadges, SelfViewNote } from "@/modules/hub/components/profile-view";
import { getProfileView, getPublicProfile } from "@/modules/hub/queries";
import { gradeLabel, greetingName, joinedLabel } from "@/modules/hub/service";
import { ProfileWidgetArea } from "@/modules/hub/widgets";

export async function generateMetadata(props: PageProps<"/u/[username]">): Promise<Metadata> {
  const viewer = await getCurrentUser();
  if (!viewer) return { title: "Member profile" };
  const { username } = await props.params;
  const profile = await getPublicProfile(username);
  const visible = profile && (!profile.paused || profile.id === viewer.id || can(viewer, "users.manage"));
  return { title: visible ? `${profile.displayName} (@${profile.username})` : "Member not found" };
}

/** Members-only profile: public basics + badges; private progress only for the member and admins. */
export default async function ProfilePage(props: PageProps<"/u/[username]">) {
  const [viewer, { username }] = await Promise.all([requireUser(), props.params]);
  const view = await getProfileView(viewer, username, { profile: await getPublicProfile(username) });
  if (!view) notFound();

  const { profile, isSelf } = view;
  const grade = gradeLabel(profile.grade, profile.role);
  const firstName = greetingName(profile.displayName, profile.role);

  return (
    <>
      <PageHeader
        title={profile.displayName}
        description={
          <>
            <span className="block">@{profile.username}</span>
            <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
              <RoleBadge role={profile.role} />
              {grade && <span>{grade}</span>}
              <span>{joinedLabel(profile.joinedAt)}</span>
            </span>
          </>
        }
        emoji={profile.avatar.emoji}
        tone={profile.avatar.color}
        actions={
          isSelf ? (
            <Button asChild variant="outline">
              <Link href="/hub/settings">
                <Pencil aria-hidden data-icon="inline-start" />
                Edit profile
              </Link>
            </Button>
          ) : can(viewer, "users.manage") ? (
            <Button asChild variant="outline">
              <Link href={`/admin/users?q=${encodeURIComponent(profile.username)}`}>
                <ShieldCheck aria-hidden data-icon="inline-start" />
                Manage member
              </Link>
            </Button>
          ) : undefined
        }
      />

      {(profile.paused || isSelf) && (
        <div className="mb-10 space-y-3">
          {profile.paused && <PausedNote />}
          {isSelf && <SelfViewNote />}
        </div>
      )}

      <div className="space-y-12">
        <Section id="badges" title="Badges" description={`${view.badges.length} earned`}>
          <ProfileBadges badges={view.badges} isSelf={isSelf} name={firstName} />
        </Section>

        {view.private && (
          <Section id="progress" title="Progress">
            <PrivateProgress stats={view.private.stats} recentXp={view.private.recentXp} isSelf={isSelf} />
          </Section>
        )}

        <ProfileWidgetArea viewer={viewer} profile={profile} isSelf={isSelf} canSeePrivate={view.canSeePrivate} />
      </div>
    </>
  );
}
