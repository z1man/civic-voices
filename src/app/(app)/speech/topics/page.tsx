import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { requireUser } from "@/lib/auth/session";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { TopicDeck } from "@/modules/speech/components/topic-deck";

export const metadata: Metadata = { title: "Table Topics · Speech Studio" };

export default async function Page() {
  await requireUser();
  return <>
    <PageHeader title="An idea worth speaking about" eyebrow="Speech Studio · Table Topics" tone="sun" emoji="light-bulb"
      description="150 conversation starters. Pick your mood, draw a card, and see where your voice takes you." />
    <SpeechNav current="/speech/topics" />
    <TopicDeck />
  </>;
}
