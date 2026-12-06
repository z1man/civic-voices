import "server-only";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock3, Monitor, ShieldCheck, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { HostRoomForm } from "@/modules/live/components/room-forms";
import { listHostQuizzes } from "@/modules/practice/queries";

export const metadata: Metadata = { title: "Host a live quiz" };

export default async function HostPage() {
  const viewer = await requireUser();
  if (!can(viewer, "live.host")) notFound();
  const quizzes = await listHostQuizzes(viewer);
  const hasQuestions = quizzes.some((quiz) => quiz.questionCount > 0);
  return (
    <>
      <PageHeader title="Set the room for discovery" description="Pick a quiz, give everyone enough thinking time, and bring your group together."
        emoji="high-voltage" tone="grape" breadcrumb={[{ label: "Live Quiz", href: "/live" }, { label: "Host a quiz" }]} />
      {!hasQuestions ? (
        <EmptyState title="A good quiz starts with a few questions" emoji="books" tone="grape"
          description="There are no published quizzes with questions yet. Publish one in the quiz builder, then come back to host."
          action={<Button asChild size="lg"><Link href="/admin/quizzes">Open quiz builder</Link></Button>} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader><h2 className="font-display text-2xl font-semibold">Your quiz, your pace</h2></CardHeader>
            <CardContent><HostRoomForm quizzes={quizzes} /></CardContent>
          </Card>
          <aside className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6" aria-label="Hosting tips">
            <h2 className="font-display text-xl font-semibold">A thoughtful host&apos;s checklist</h2>
            {[
              { icon: Users, title: "Invite everyone first", copy: "Up to 100 players can join the lobby. You host rather than compete. Existing players can reconnect after the start." },
              { icon: Clock3, title: "Time to think, then discuss", copy: "The server closes answers at the deadline. Reveal each answer when you're ready, and pause to explain before the next question." },
              { icon: Monitor, title: "Use the projector view", copy: "It shows the PIN, questions and opt-in podium without private teaching data. Fullscreen is optional; all controls work with a keyboard." },
              { icon: ShieldCheck, title: "Finish to celebrate participation", copy: "Players who answered can receive rewards once per room, within daily limits. Closing early cancels rewards." },
            ].map(({ icon: Icon, title, copy }) => (
              <div key={title} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-grape-ink" />
                <div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{copy}</p></div>
              </div>
            ))}
          </aside>
        </div>
      )}
    </>
  );
}
