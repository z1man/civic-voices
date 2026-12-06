import "server-only";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hash, Presentation, ShieldCheck } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { JoinRoomForm } from "@/modules/live/components/room-forms";
import { getRecentSessions } from "@/modules/live/queries";
import type { LiveState } from "@/modules/live/types";

export const metadata: Metadata = { title: "Live Quiz" };

const stateLabels: Record<LiveState, string> = {
  lobby: "Lobby open", question: "In progress", reveal: "In progress", finished: "Finished", cancelled: "Closed",
};

export default async function LivePage({ searchParams }: PageProps<"/live">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const [recent, search] = await Promise.all([getRecentSessions(viewer), searchParams]);
  const pin = typeof search.pin === "string" && /^\d{6}$/.test(search.pin) ? search.pin : "";
  return (
    <>
      <PageHeader
        title="Live Quiz"
        description="One room. Different perspectives. Learn together, one question at a time."
        emoji="high-voltage"
        tone="grape"
        actions={can(viewer, "live.host") && <Button asChild size="lg"><Link href="/live/host"><Presentation aria-hidden data-icon="inline-start" /> Host a quiz</Link></Button>}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><Hash aria-hidden className="size-6 text-grape-ink" /> Join your room</h2>
            <p className="mt-2 text-sm text-muted-foreground">A club host will share a PIN when the lobby is ready.</p>
          </CardHeader>
          <CardContent><JoinRoomForm defaultPin={pin} /></CardContent>
        </Card>
        <div className="space-y-5 rounded-2xl bg-grape-soft p-6 text-grape-ink sm:p-8">
          <p className="text-xs font-semibold tracking-widest uppercase">A shared moment of discovery</p>
          <h2 className="font-display text-3xl font-semibold">Think it through. Then talk it through.</h2>
          <ol className="space-y-4">
            {[
              ["Join before the start", "Use your own account and the host's PIN. Your seat stays saved if you reconnect."],
              ["Give each question a go", "Choose, select all that apply, or write a short answer before the timer closes."],
              ["Make room for the explanation", "Review the reveal together. Everyone who answers can earn participation rewards."],
            ].map(([title, description], index) => (
              <li key={title} className="flex gap-3">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-card/60 text-sm font-semibold">{index + 1}</span>
                <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed">{description}</p></div>
              </li>
            ))}
          </ol>
          <p className="flex items-start gap-2 border-t border-current/15 pt-4 text-sm leading-relaxed"><ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" /> Scores are private. Public room results only include members who opted in, when leaderboards are enabled.</p>
        </div>
      </div>
      <Section title="Your rooms" description="Only rooms you host or have joined appear here." className="mt-10">
        {recent.length === 0 ? (
          <EmptyState emoji="high-voltage" tone="grape" title="Your next shared challenge starts here" description="No rooms yet. Join with a PIN during a club quiz, and your room will be easy to find here." />
        ) : (
          <DataList>
            {recent.map((room) => (
              <DataListItem
                key={room.id}
                title={room.title}
                href={`/live/${room.id}`}
                description={room.hosting ? "Return to your host controls" : "Reopen your saved place"}
                emoji={room.emoji}
                tone="grape"
                meta={<RelativeTime date={room.createdAt} />}
                trailing={<Badge variant="secondary">{stateLabels[room.state]}</Badge>}
              />
            ))}
          </DataList>
        )}
      </Section>
    </>
  );
}
