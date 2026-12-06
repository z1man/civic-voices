import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LockKeyhole, MessageSquareText, Mic, Shuffle, Timer } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { PostingNotice } from "@/modules/speech/components/posting-notice";
import { SpeechNav } from "@/modules/speech/components/speech-nav";
import { getSpeechSummary } from "@/modules/speech/queries";

export const metadata: Metadata = { title: "Speech Studio" };

const TOOLS = [
  { title: "Find your words", eyebrow: "01 · Table Topics", description: "150 original prompts, seven categories, and a little room for surprise.", href: "/speech/topics", action: "Draw a topic", Icon: Shuffle, style: "bg-sun-soft text-sun-ink" },
  { title: "Practice your pace", eyebrow: "02 · Timing lights", description: "A calm, clear timer with ten presets and a fullscreen projector view.", href: "/speech/timer", action: "Open the timer", Icon: Timer, style: "bg-leaf-soft text-leaf-ink" },
  { title: "Notice your progress", eyebrow: "03 · Your private log", description: "Record a speech, reflect on a small win, and choose what to try next.", href: "/speech/log", action: "Open my speech log", Icon: Mic, style: "bg-coral-soft text-coral-ink" },
  { title: "Help a voice grow", eyebrow: "04 · Invited feedback", description: "An invitation, seven thoughtful criteria, and a kind glow and grow.", href: "/speech/feedback", action: "View my requests", Icon: MessageSquareText, style: "bg-sky-soft text-sky-ink" },
];

export default async function Page() {
  const user = await requireUser();
  const summary = await getSpeechSummary(user.id);
  return <>
    <PageHeader title="Speech Studio" description="A safe space to try an idea, find your rhythm, and build a little more confidence."
      eyebrow="Practice makes progress" emoji="microphone" tone="coral" />
    <SpeechNav current="/speech" />
    <PostingNotice user={user} />
    <Section title="Your next small step" description="Start anywhere. There is no audience to impress here.">
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map(({ Icon, ...tool }) => <article key={tool.href} className="flex flex-col items-start gap-4 rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
          <span className={`grid size-12 place-items-center rounded-xl ${tool.style}`}><Icon aria-hidden className="size-6" /></span>
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{tool.eyebrow}</p>
            <h2 className="font-display text-2xl font-semibold">{tool.title}</h2>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{tool.description}</p>
          </div>
          <Button asChild size="lg" variant="outline" className="mt-auto"><Link href={tool.href}>{tool.action}<ArrowRight aria-hidden /></Link></Button>
        </article>)}
      </div>
    </Section>
    <Section title="Your progress, just for you" className="mt-10">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Speeches logged" value={summary.totalSpeeches} icon={Mic} tone="coral" hint="Every attempt is a step forward." href="/speech/log" />
        <StatCard label="Feedback received" value={summary.publishedFeedbackReceived} icon={MessageSquareText} tone="teal" hint="Approved reviews, not a scoreboard." href="/speech/log" />
        <StatCard label="Invitations to review" value={summary.openFeedbackRequests} icon={LockKeyhole} tone="sky" hint="Only speeches shared with you." href="/speech/feedback" />
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"><LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
        Logs are private by default. You choose the reviewers for each speech; moderators keep the space safe. No recordings, uploads, direct messages, or public ratings.</p>
    </Section>
  </>;
}
