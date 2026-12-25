import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Settings2 } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RefreshAt } from "@/components/shared/refresh-at";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { PANEL } from "@/modules/classes/student/components/bits";
import { EnrolledClassCard, OpenClassCard, TaughtClassCard } from "@/modules/classes/student/components/class-cards";
import { ClassesFlash } from "@/modules/classes/student/components/classes-flash";
import { ForgetOldCopies } from "@/modules/classes/student/components/forget-old-copies";
import { JoinCodeForm } from "@/modules/classes/student/components/membership";
import { SessionHero } from "@/modules/classes/student/components/session-hero";
import { ReturnedList, TodoList } from "@/modules/classes/student/components/todo-list";
import { getClassesHome } from "@/modules/classes/student/queries";
import { classHref, nextRefreshAt, sessionHref } from "@/modules/classes/student/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Classes" };

const nav = APP_NAV.find((item) => item.href === "/classes")!;
const SHOWN_TODOS = 5;

export default async function ClassesPage() {
  const user = await requireUser();
  const now = new Date();
  const home = await getClassesHome(user, now);
  const { enrolled, taught, open, past, todos, returned } = home;
  const teaches = can(user, "classes.manage");
  // The advisor runs every class, and guests can only look, so neither joins one.
  const joins = can(user, "rewards.earn") && !can(user, "classes.manage_all");
  const current = [...enrolled, ...taught];
  const live = current
    .flatMap(({ klass, next }) => (next?.phase === "live" || next?.phase === "soon" ? [{ klass, session: next }] : []))
    .sort((a, b) => a.session.startsAt.getTime() - b.session.startsAt.getTime());
  const refreshAt = nextRefreshAt(
    current.flatMap(({ next }) => next ?? []),
    now,
  );
  const cards = cn("grid grid-cols-1 gap-4 md:grid-cols-2", !joins && "xl:grid-cols-3");
  const showEnrolled = joins && (enrolled.length > 0 || taught.length === 0);
  const rows = [showEnrolled, taught.length > 0, open.length > 0, past.length > 0].filter(Boolean).length;

  return (
    <>
      <ClassesFlash />
      <ForgetOldCopies />
      <RefreshAt at={refreshAt?.toISOString() ?? null} />
      <PageHeader
        title={nav.label}
        description={nav.description}
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <>
            {teaches && (
              <Button asChild variant="outline">
                <Link href="/admin/classes">
                  <Settings2 aria-hidden data-icon="inline-start" />
                  Manage classes
                </Link>
              </Button>
            )}
            {joins && current.length > 0 && (
              <Button asChild variant="outline">
                <Link href="/classes/join">
                  <KeyRound aria-hidden data-icon="inline-start" />
                  Join with a code
                </Link>
              </Button>
            )}
          </>
        }
      />

      {live.length > 0 && (
        <div className="mb-10 grid gap-4">
          {live.map(({ klass, session }) => (
            <SessionHero key={session.id} session={session} now={now} tone={klass.tone} eyebrow={klass.title} href={sessionHref(klass.id, session.id)} />
          ))}
        </div>
      )}

      {/* On a phone everything stacks in reading order. On a desk the side column runs next to all of it. */}
      <div
        style={{ "--rows": rows, "--span": rows + 1 } as React.CSSProperties}
        className={cn("grid grid-cols-1 items-start gap-x-8 gap-y-12", joins && "lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[repeat(var(--rows),auto)_1fr]")}
      >
        {showEnrolled && (
          <Section id="your-classes" title="Your classes">
            {enrolled.length > 0 ? (
              <ul className={enrolled.length > 1 ? cards : "grid grid-cols-1"}>
                {enrolled.map((item) => (
                  <li key={item.klass.id}>
                    <EnrolledClassCard item={item} now={now} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                emoji="school"
                tone="grape"
                level={3}
                title="You're not in a class yet"
                description={
                  open.length > 0
                    ? "Pick an open class below, or enter the code your teacher gave you. Sessions, materials, and assignments then show up here."
                    : "Enter the code your teacher gave you. Sessions, materials, and assignments then show up here."
                }
                action={
                  <Button asChild size="lg">
                    <Link href="/classes/join">Join with a code</Link>
                  </Button>
                }
                secondaryAction={
                  open.length > 0 && (
                    <Button asChild size="lg" variant="outline">
                      <a href="#open-classes">See open classes</a>
                    </Button>
                  )
                }
              />
            )}
          </Section>
        )}

        {joins && (
          <div className="min-w-0 space-y-8 lg:col-start-2 lg:[grid-row:1/span_var(--span)]">
            {enrolled.length > 0 && (
              <Section id="to-do" title="To do">
                {todos.length > 0 ? (
                  <>
                    <TodoList todos={todos.slice(0, SHOWN_TODOS)} now={now} showClass={enrolled.length > 1} />
                    {todos.length > SHOWN_TODOS && (
                      <p className="mt-3 text-sm text-muted-foreground">And {todos.length - SHOWN_TODOS} more in your classes.</p>
                    )}
                  </>
                ) : (
                  <p className={`${PANEL} text-sm text-muted-foreground`}>You&apos;re all caught up. New assignments show up here.</p>
                )}
              </Section>
            )}
            {returned.length > 0 && (
              <Section id="returned" title="Returned to you">
                <ReturnedList items={returned.slice(0, 3)} showClass={enrolled.length > 1} />
              </Section>
            )}
            <section aria-labelledby="join-title" className={PANEL}>
              <h2 id="join-title" className="mb-3 font-display text-lg font-semibold">
                Have a class code?
              </h2>
              <JoinCodeForm variant="box" />
            </section>
          </div>
        )}

        {taught.length > 0 && (
          <Section id="you-teach" title="Classes you teach">
            <ul className={cards}>
              {taught.map((item) => (
                <li key={item.klass.id}>
                  <TaughtClassCard item={item} now={now} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {!joins && taught.length === 0 && (
          <EmptyState
            emoji="school"
            tone="grape"
            title={teaches ? "You're not teaching a class yourself" : "Classes are for club members"}
            description={
              teaches
                ? "As the advisor you can still open and run every class from the console."
                : "Guests are welcome to look around. Members use this page to join live sessions, turn in assignments, and see feedback."
            }
            action={
              teaches && (
                <Button asChild size="lg">
                  <Link href="/admin/classes">Manage classes</Link>
                </Button>
              )
            }
          />
        )}

        {open.length > 0 && (
          <Section id="open-classes" title="Open classes" description="Any member can join these.">
            <ul className={cards}>
              {open.map((item) => (
                <li key={item.klass.id}>
                  <OpenClassCard item={item} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {past.length > 0 && (
          <Section id="past-classes" title="Past classes" description="Finished classes stay here with their materials and feedback.">
            <DataList aria-label="Past classes">
              {past.map(({ klass, as }) => (
                <DataListItem
                  key={klass.id}
                  href={classHref(klass.id)}
                  emoji={klass.emoji}
                  tone={klass.tone}
                  title={klass.title}
                  description={klass.summary}
                  trailing={as === "teacher" ? <span className="text-xs font-medium text-muted-foreground">You taught this</span> : undefined}
                />
              ))}
            </DataList>
          </Section>
        )}
      </div>
    </>
  );
}
