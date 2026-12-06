import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole, Mic, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { ReportButton } from "@/components/shared/report-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { getSpeechType } from "@/modules/speech/content";
import { PostingNotice } from "@/modules/speech/components/posting-notice";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { listSpeechLogs } from "@/modules/speech/queries";
import { formatDuration } from "@/modules/speech/service";

export const metadata: Metadata = { title: "My Speech Log" };

export default async function Page({ searchParams }: PageProps<"/speech/log">) {
  const user = await requireUser();
  const query = await searchParams;
  const page = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Math.max(1, Number(query.page)) : 1;
  const { logs, totalPages } = await listSpeechLogs(user, page);
  const create = can(user, "content.post") && <Button asChild size="lg"><Link href="/speech/log/new"><Plus aria-hidden />Log a speech</Link></Button>;
  return <>
    <PageHeader title="Your voice, in progress" eyebrow="My private speech log" emoji="microphone" tone="coral"
      description="A record of trying, learning, and speaking a little more like yourself." actions={create} />
    <SpeechNav current="/speech/log" />
    <PostingNotice user={user} />
    <p className="mb-5 flex items-start gap-2 text-sm text-muted-foreground"><LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
      Only your speeches appear here. Approval never turns a log into a public post.</p>
    {logs.length ? <div className="space-y-4">
      {logs.map((log) => <article key={log.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs text-muted-foreground">{formatClub(log.spokenAt, "MMM d, yyyy")} · {getSpeechType(log.speechTypeId)?.name} · {formatDuration(log.durationSec)}</p>
          <h2 className="font-display text-xl font-semibold break-words"><Link href={`/speech/log/${log.id}`} className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">{log.title}</Link></h2>
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={log.status} /><span className="text-xs text-muted-foreground">Private · invite-only feedback</span></div>
        </div>
        <ReportButton targetType="speech_log" targetId={log.id} noun="speech log" />
      </article>)}
      <PaginationLinks page={Math.min(page, totalPages)} totalPages={totalPages} basePath="/speech/log" />
    </div> : <EmptyState icon={Mic} title="Every confident voice starts somewhere"
      description={can(user, "content.post") ? "Log a speech you have practiced. A title, a date, and one small reflection are a great beginning." : "Try the timing lights or draw a Table Topic. You don't need to save a log to practice."}
      action={create || <Button asChild size="lg"><Link href="/speech/timer">Try the timer</Link></Button>}
      secondaryAction={<Button asChild variant="ghost" size="lg"><Link href="/speech/topics">Find a topic</Link></Button>} />}
  </>;
}
