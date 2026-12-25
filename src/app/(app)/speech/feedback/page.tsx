import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ReportButton } from "@/components/shared/report-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { PostingNotice } from "@/modules/speech/components/posting-notice";
import { PrivateStatus } from "@/modules/speech/components/private-status";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { listReviewInvitations } from "@/modules/speech/queries";

export const metadata: Metadata = { title: "My Feedback Requests" };

export default async function Page() {
  const user = await requireUser();
  const invitations = await listReviewInvitations(user);
  return <>
    <PageHeader title="Help a voice grow" eyebrow="Your feedback invitations" emoji="speech-balloon" tone="sky"
      description="Only speeches whose speakers chose you. A thoughtful observation can make someone's next attempt a little easier." />
    <SpeechNav current="/speech/feedback" />
    <PostingNotice user={user} />
    {invitations.length ? <div className="space-y-4">{invitations.map((invitation) => <article key={invitation.id}
      className="flex flex-wrap items-start justify-between gap-4 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs text-muted-foreground">{invitation.speakerName} · @{invitation.speakerUsername} · {formatClub(invitation.spokenAt, "MMM d, yyyy")}</p>
        <h2 className="font-display text-xl font-semibold break-words"><Link href={`/speech/log/${invitation.logId}`} className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">{invitation.title}</Link></h2>
        <div className="flex flex-wrap gap-2"><PrivateStatus status={invitation.status} /><Badge variant="outline">{invitation.feedbackStatus ? "Review saved" : "Ready for your feedback"}</Badge></div>
        {invitation.feedbackStatus && <p className="text-xs text-muted-foreground">Your feedback: <PrivateStatus status={invitation.feedbackStatus} /></p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="lg"><Link href={`/speech/log/${invitation.logId}`}>{invitation.feedbackStatus ? "Open my review" : "Review this speech"}</Link></Button>
        <ReportButton targetType="speech_log" targetId={invitation.logId} noun="speech log" />
      </div>
    </article>)}</div> : <EmptyState icon={MessageSquareText} title="An invitation makes it personal"
      description="When a speaker invites you to review an approved speech, it will appear here. There is no club-wide feed of private logs."
      action={<Button asChild size="lg"><Link href="/speech/topics">Explore Table Topics</Link></Button>} />}
  </>;
}
