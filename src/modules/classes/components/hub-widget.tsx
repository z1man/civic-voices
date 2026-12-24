import "server-only";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { RefreshAt } from "../student/components/refresh-at";
import { SessionHero } from "../student/components/session-hero";
import { ReturnedList, TodoList } from "../student/components/todo-list";
import { getClassesHome } from "../student/queries";
import { nextRefreshAt, sessionHref } from "../student/service";

const TODO_DAYS = 7;
const SHOWN = 4;

/**
 * Hub dashboard (`area: "main"`): the member's next class session, with the room button while it is open, work due in
 * the next 7 days or missing, and what just came back. Teachers get the next session they teach. Only the viewer's
 * own work. Renders nothing for people without a class, or when nothing is coming up.
 */
export async function ClassesHubWidget({ user, now }: HubWidgetProps) {
  const { enrolled, taught, todos, returned } = await getClassesHome(user, now);
  const upcoming = [...enrolled, ...taught.filter(({ klass }) => klass.status === "active")]
    .flatMap(({ klass, next }) => (next ? [{ klass, session: next }] : []))
    .sort((a, b) => a.session.startsAt.getTime() - b.session.startsAt.getTime());
  const next = upcoming[0];
  const until = now.getTime() + TODO_DAYS * 86_400_000;
  const due = todos.filter((todo) => todo.state === "missing" || (todo.dueAt && todo.dueAt.getTime() <= until));
  if (!next && due.length === 0 && returned.length === 0) return null;

  const several = enrolled.length > 1;
  return (
    <HubSection id="classes-next" eyebrow="Learn together" emoji="school" tone="grape" title="Your classes" href="/classes" linkLabel="All classes">
      <RefreshAt at={nextRefreshAt(upcoming.map(({ session }) => session), now)?.toISOString() ?? null} />
      <div className="grid gap-4">
        {next && (
          <SessionHero session={next.session} now={now} tone={next.klass.tone} eyebrow={next.klass.title} href={sessionHref(next.klass.id, next.session.id)} level={3} stacked />
        )}
        {due.length > 0 && <TodoList todos={due.slice(0, SHOWN)} now={now} showClass={several} label="Class work due soon" />}
        {due.length > SHOWN && (
          <p className="text-sm text-muted-foreground">
            And {due.length - SHOWN} more on your class pages.
          </p>
        )}
        {returned.length > 0 && <ReturnedList items={returned.slice(0, 2)} showClass={several} />}
        {due.length === 0 && enrolled.length > 0 && returned.length === 0 && (
          <HubCard className="flex flex-wrap items-center justify-between gap-3 py-4">
            <p className="text-sm text-muted-foreground">No class work due in the next {TODO_DAYS} days.</p>
            <Button asChild size="sm" variant="ghost">
              <Link href="/classes">
                Look ahead
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </HubCard>
        )}
      </div>
    </HubSection>
  );
}
