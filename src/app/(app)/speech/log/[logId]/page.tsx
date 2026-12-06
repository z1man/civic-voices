import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LockKeyhole, MessageSquareText, Pencil } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { ReportButton } from "@/components/shared/report-button";
import { Section } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { getSpeechType } from "@/modules/speech/content";
import { DeleteLogButton } from "@/modules/speech/components/delete-buttons";
import { FeedbackCard } from "@/modules/speech/components/feedback-card";
import { FeedbackForm } from "@/modules/speech/components/feedback-form";
import { InvitationManager } from "@/modules/speech/components/invitation-manager";
import { PostingNotice } from "@/modules/speech/components/posting-notice";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { getReviewRequest, getSpeechLog, listEligibleReviewers, listSpeechFeedback, listSpeechRequests } from "@/modules/speech/queries";
import { formatDuration } from "@/modules/speech/service";

export const metadata: Metadata = { title: "Private Speech · Speech Studio" };

export default async function Page({ params }: PageProps<"/speech/log/[logId]">) {
  const user = await requireUser();
  const { logId } = await params;
  const log = await getSpeechLog(user, logId);
  if (!log) notFound();
  const owner = log.speakerId === user.id;
  const [feedback, requests, reviewers, invitation] = await Promise.all([
    listSpeechFeedback(user, logId), owner ? listSpeechRequests(user, logId) : [],
    owner ? listEligibleReviewers(user, logId) : [], getReviewRequest(user, logId),
  ]);
  const ownFeedback = feedback.find((item) => item.authorId === user.id);
  return <>
    <PageHeader title={log.title} eyebrow="Private speech" emoji="microphone" tone="coral"
      description={`${owner ? "Your speech" : `${log.speakerName} · @${log.speakerUsername}`} · ${formatClub(log.spokenAt, "MMMM d, yyyy")} · ${formatDuration(log.durationSec)} · ${getSpeechType(log.speechTypeId)?.name ?? "Speech"}`}
      breadcrumb={[{ label: "Speech Studio", href: "/speech" }, { label: owner ? "My speech log" : "Feedback requests", href: owner ? "/speech/log" : "/speech/feedback" }, { label: "Speech" }]}
      actions={owner && can(user, "content.post") && <Button asChild variant="outline" size="lg"><Link href={`/speech/log/${log.id}/edit`}><Pencil aria-hidden />Edit log</Link></Button>} />
    <SpeechNav current={owner ? "/speech/log" : "/speech/feedback"} />
    <PostingNotice user={user} />
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <Badge variant="outline"><LockKeyhole aria-hidden />Private by default</Badge><StatusBadge status={log.status} /><ReportButton targetType="speech_log" targetId={log.id} noun="speech log" />
    </div>
    {!owner && can(user, "content.moderate") && <p className="mb-6 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">You have moderator access to this private context. Use the shared moderation queue for approval, hiding, or rejection.</p>}
    <Section title={owner ? "Your reflection" : "The speaker’s reflection"}>
      {log.reflection ? <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8"><Markdown source={log.reflection} /></div>
        : <EmptyState icon={Pencil} title="Room to reflect" description={owner ? "Add a thought about what worked and what you want to try next." : "The speaker hasn't added a reflection."} size="sm" />}
    </Section>
    {owner && <Section title="Choose your reviewers" description="Your log is not shared with other members unless you invite them." className="mt-10">
      <InvitationManager logId={log.id} status={log.status} reviewers={reviewers} requests={requests} canPost={can(user, "content.post")} />
    </Section>}
    <Section title={owner ? "Feedback for your next step" : "Feedback in this context"}
      description={owner ? "Only approved feedback appears here, unless you have moderator access." : "You can see your own review, not other reviewers’ work. Moderators have safety access."} className="mt-10">
      {feedback.length ? <div className="space-y-5">{feedback.map((item) => <FeedbackCard key={item.id} feedback={item} viewerId={user.id} />)}</div>
        : <EmptyState icon={MessageSquareText} title={owner ? "Growth sounds like a kind conversation" : "Start with something that worked"}
          description={owner ? "When invited reviewers' feedback is approved, you will find their encouragement and ideas here." : "Your own feedback will appear here. No one else's review is shared with you."} size="sm" />}
    </Section>
    {invitation && <Section title={ownFeedback ? "Refine your feedback" : "Give kind, specific feedback"} className="mt-10">
      <FeedbackForm key={ownFeedback?.id ?? "new-feedback"} logId={log.id} existing={ownFeedback} />
    </Section>}
    {owner && <div className="mt-10 border-t pt-6"><DeleteLogButton id={log.id} /></div>}
  </>;
}
