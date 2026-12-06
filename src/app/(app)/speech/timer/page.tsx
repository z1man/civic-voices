import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { TABLE_TOPICS } from "@/modules/speech/content";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { SpeechTimer } from "@/modules/speech/components/speech-timer";

export const metadata: Metadata = { title: "Timing Lights · Speech Studio" };

export default async function Page({ searchParams }: PageProps<"/speech/timer">) {
  const user = await requireUser();
  const query = await searchParams;
  const topic = TABLE_TOPICS.find((item) => item.id === query.topic);
  return <>
    <PageHeader title="Make room for your voice" eyebrow="Speech Studio · timing lights" tone="leaf" emoji="stopwatch"
      description="One idea at a time. Let the lights guide your pace, not your confidence." />
    <SpeechNav current="/speech/timer" />
    <SpeechTimer topic={topic} initialType={typeof query.type === "string" ? query.type : undefined} canLog={can(user, "content.post")} />
  </>;
}
