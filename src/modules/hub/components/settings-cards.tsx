import Link from "next/link";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import type { SessionUser } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { CONSENT_LABELS, gradeLabel } from "../service";
import { HubCard } from "./hub-section";

/** Read-only account facts. Never shows the (placeholder) email or internal ids. */
export function AccountCard({ user, joinedAt }: { user: SessionUser; joinedAt: Date | null }) {
  const consent = CONSENT_LABELS[user.consentStatus];
  const rows: { label: string; value: React.ReactNode; hint?: string }[] = [
    { label: "Username", value: <span className="font-mono text-[0.8125rem]">@{user.username}</span> },
    { label: "Role", value: <RoleBadge role={user.role} /> },
    { label: "Grade", value: gradeLabel(user.grade, user.role) ?? (user.ageBand === "adult" ? "Adult" : "Not set") },
    ...(user.ageBand === "adult" ? [] : [{ label: "Parent permission", value: consent.label, hint: consent.description }]),
    ...(joinedAt ? [{ label: "Member since", value: formatClub(joinedAt, "MMMM d, yyyy") }] : []),
  ];
  return (
    <HubCard className="p-0" role="region" aria-labelledby="account-card-title">
      <div className="flex items-center gap-3.5 border-b border-border/70 px-5 py-4">
        <UserAvatar avatar={user.avatar} size="lg" role={user.role} />
        <div className="min-w-0">
          <h2 id="account-card-title" className="truncate font-display text-lg leading-tight font-semibold">
            {user.displayName}
          </h2>
          <Link href={`/u/${encodeURIComponent(user.username)}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            View my profile
          </Link>
        </div>
      </div>
      <dl className="divide-y divide-border/70 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="space-y-1 px-5 py-3">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="text-right font-medium">{row.value}</dd>
            </div>
            {row.hint && <p className="text-xs text-muted-foreground">{row.hint}</p>}
          </div>
        ))}
      </dl>
      <p className="border-t border-border/70 bg-muted/40 px-5 py-3 text-xs text-muted-foreground">
        Need a different username or grade? Ask {CLUB.advisor.name} to update them.
      </p>
    </HubCard>
  );
}

const PRIVACY_POINTS = [
  "We never ask for your email address, phone number, or photos.",
  "Members see your display name, @username, avatar, role, grade, and badges.",
  "Your level, XP, coins, streak, and history are private — only you and the advisor can see them.",
  "There are no private messages. Conversations happen in moderated club spaces.",
  "Want your account deleted? Ask the advisor and everything in it is removed.",
];

/** Plain-language summary of what's shared and what stays private. */
export function PrivacyNote() {
  return (
    <HubCard className="space-y-4" role="region" aria-labelledby="privacy-note-title">
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-teal-soft text-teal-ink">
          <ShieldCheck className="size-4" />
        </span>
        <h2 id="privacy-note-title" className="font-display text-base font-semibold">
          Your privacy
        </h2>
      </div>
      <ul className="space-y-2.5 text-sm text-muted-foreground">
        {PRIVACY_POINTS.map((point) => (
          <li key={point} className="flex gap-2.5">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-teal" />
            {point}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link href="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">
          Privacy notice
        </Link>
        <Link href="/guidelines" className="font-medium text-primary underline-offset-4 hover:underline">
          Community guidelines
        </Link>
      </div>
    </HubCard>
  );
}

/** Link to the change-password page. */
export function PasswordCard() {
  return (
    <HubCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3.5">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <KeyRound className="size-5" />
        </span>
        <p className="text-sm text-muted-foreground">
          Pick a new password any time. You&apos;ll stay signed in here and be signed out everywhere else. Forgot it? The advisor
          can give you a temporary one.
        </p>
      </div>
      <Button asChild variant="outline" className="shrink-0">
        <Link href="/change-password">
          Change password
          <ArrowRight aria-hidden data-icon="inline-end" />
        </Link>
      </Button>
    </HubCard>
  );
}
