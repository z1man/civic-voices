import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { clubDayKey } from "@/lib/time";
import { LogForm } from "@/modules/speech/components/log-form";
import { PostingNotice } from "@/modules/speech/components/posting-notice";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { getSpeechLog } from "@/modules/speech/queries";

export const metadata: Metadata = { title: "Edit My Speech Log" };

export default async function Page({ params }: PageProps<"/speech/log/[logId]/edit">) {
  const user = await requireUser();
  const { logId } = await params;
  const log = await getSpeechLog(user, logId);
  if (!log || log.speakerId !== user.id) notFound();
  return <>
    <PageHeader title="Make room for a new thought" eyebrow="Edit your private log" emoji="memo" tone="coral"
      description="Your reflection can grow along with your confidence."
      breadcrumb={[{ label: "My speech log", href: "/speech/log" }, { label: "Speech", href: `/speech/log/${log.id}` }, { label: "Edit" }]} />
    <SpeechNav current="/speech/log" />
    <PostingNotice user={user} />
    {can(user, "content.post") && <LogForm editing today={clubDayKey()} initial={{
      id: log.id, title: log.title, speechTypeId: log.speechTypeId, spokenOn: clubDayKey(log.spokenAt),
      durationSec: log.durationSec, reflection: log.reflection,
    }} />}
  </>;
}
