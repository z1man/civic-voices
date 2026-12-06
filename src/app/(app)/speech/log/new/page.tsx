import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { clubDayKey } from "@/lib/time";
import { getSpeechType, TABLE_TOPICS } from "@/modules/speech/content";
import { LogForm } from "@/modules/speech/components/log-form";
import { PostingNotice } from "@/modules/speech/components/posting-notice";
import { SpeechNav } from "@/modules/speech/components/speech-nav";

export const metadata: Metadata = { title: "Log a Speech" };

export default async function Page({ searchParams }: PageProps<"/speech/log/new">) {
  const user = await requireUser();
  const query = await searchParams;
  const today = clubDayKey();
  const topic = TABLE_TOPICS.find((item) => item.id === query.topic);
  const duration = typeof query.duration === "string" && /^\d{1,4}$/.test(query.duration) ? Number(query.duration) : 90;
  return <>
    <PageHeader title="Capture a little progress" eyebrow="Speech Studio · new log" emoji="memo" tone="coral"
      description="It doesn't have to be perfect to count as practice." breadcrumb={[{ label: "My speech log", href: "/speech/log" }, { label: "New speech" }]} />
    <SpeechNav current="/speech/log" />
    <PostingNotice user={user} />
    {can(user, "content.post") && <LogForm today={today} initial={{
      id: crypto.randomUUID(), title: topic ? `Table Topic: ${topic.prompt}`.slice(0, 120) : "",
      speechTypeId: typeof query.type === "string" && getSpeechType(query.type) ? query.type : "table-topics",
      durationSec: Math.min(7200, Math.max(1, duration)), spokenOn: today, reflection: "",
    }} />}
  </>;
}
