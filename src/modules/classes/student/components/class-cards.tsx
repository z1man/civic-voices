import Link from "next/link";
import { ArrowRight, Clock3, ListTodo, MessageSquareText, Settings2, Users } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { formatTimeRange, relativeDay } from "@/lib/dates";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CLASS_STATUS_META } from "../../constants";
import type { ClassInfo, ClassPerson, EnrolledClass, OpenClass, SessionSummary, TaughtClass } from "../queries";
import { classHref, manageHref } from "../service";
import { DOT } from "./bits";
import { PhasePill, Pill } from "./pills";

const CARD = "relative flex h-full flex-col overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8";
const COVER_LINK =
  "outline-none after:absolute after:inset-0 after:rounded-xl group-hover/card:underline group-hover/card:decoration-foreground/30 group-hover/card:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset";

function names(people: ClassPerson[]): string {
  return new Intl.ListFormat("en-US").format(people.map((person) => person.displayName));
}

/** Emoji tile, title (the whole card links there) and a few short lines about the class. */
function CardHead({ klass, href, lines, children }: { klass: ClassInfo; href: string; lines: string[]; children?: React.ReactNode }) {
  const t = tone(klass.tone);
  return (
    <div className="flex items-start gap-3.5 p-5 pb-4">
      <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-xl", t.softBg)}>
        <Emoji name={klass.emoji} size={30} decorative />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="font-display text-lg leading-snug font-semibold">
          <Link href={href} className={COVER_LINK}>
            {klass.title}
          </Link>
        </h3>
        {lines.filter(Boolean).map((line) => (
          <p key={line} className="text-sm text-muted-foreground">
            {line}
          </p>
        ))}
        {children}
      </div>
    </div>
  );
}

/** "Next: Tomorrow, 4:30–5:30 PM" with the session's title, or that nothing is planned. */
function NextUp({ next, now }: { next: SessionSummary | null; now: Date }) {
  if (!next) {
    return (
      <p className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <Clock3 aria-hidden className="size-4 shrink-0" />
        No session planned yet
      </p>
    );
  }
  const open = next.phase === "live" || next.phase === "soon";
  return (
    <div className="flex min-w-0 items-start gap-2.5 text-sm">
      <Clock3 aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {open && <PhasePill session={next} />}
          {relativeDay(next.startsAt, now)}, {formatTimeRange(next.startsAt, next.endsAt)}
        </p>
        <p className="line-clamp-2 text-muted-foreground">{[next.title, next.place || (next.roomHost ? "Online" : "")].filter(Boolean).join(DOT)}</p>
      </div>
    </div>
  );
}

/** A class the member studies in: what's next, what's due, and what came back. */
export function EnrolledClassCard({ item, now }: { item: EnrolledClass; now: Date }) {
  const { klass, teachers, next, todos, missing, returned } = item;
  return (
    <article className={cn(CARD, "group/card transition-shadow hover:shadow-md")}>
      <CardHead klass={klass} href={classHref(klass.id)} lines={[klass.scheduleNote, teachers.length > 0 ? `Taught by ${names(teachers)}` : ""]} />
      <div className="mt-auto border-t border-border/70 px-5 py-3.5">
        <NextUp next={next} now={now} />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/40 px-5 py-3">
        {todos > 0 ? (
          <Pill tone={missing > 0 ? "coral" : "sun"} icon={ListTodo}>
            {todos} to do{missing > 0 && `, ${missing} missing`}
          </Pill>
        ) : (
          <span className="text-sm text-muted-foreground">Nothing to do right now</span>
        )}
        {returned > 0 && (
          <Pill tone="grape" icon={MessageSquareText}>
            {returned} returned
          </Pill>
        )}
      </div>
    </article>
  );
}

/** A class the member teaches: the way to its console, and a look at what students see. */
export function TaughtClassCard({ item, now }: { item: TaughtClass; now: Date }) {
  const { klass, next, students } = item;
  return (
    <article className={cn(CARD, "group/card transition-shadow hover:shadow-md")}>
      <CardHead klass={klass} href={manageHref(klass.id)} lines={[klass.scheduleNote, plural(students, "student")]}>
        {klass.status === "draft" && <Pill>{CLASS_STATUS_META.draft.label}</Pill>}
      </CardHead>
      <div className="mt-auto border-t border-border/70 px-5 py-3.5">
        <NextUp next={next} now={now} />
      </div>
      <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/40 px-5 py-3">
        <Button asChild size="sm">
          <Link href={manageHref(klass.id)} aria-label={`Manage ${klass.title}`}>
            <Settings2 aria-hidden data-icon="inline-start" />
            Manage
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link href={classHref(klass.id)} aria-label={`See ${klass.title} as a student`}>
            Student view
          </Link>
        </Button>
      </div>
    </article>
  );
}

/** "8 of 12 spots taken", "Full", or the number of students when there is no limit. */
export function seatsLabel({ students, klass, gate }: Pick<OpenClass, "students" | "klass" | "gate">): string {
  if (!gate.ok && klass.capacity !== null) return `Full (${plural(klass.capacity, "spot")})`;
  return klass.capacity === null ? plural(students, "student") : `${students} of ${plural(klass.capacity, "spot")} taken`;
}

/** An open class the member can join: what it is about, before anything else. */
export function OpenClassCard({ item }: { item: OpenClass }) {
  const { klass, teachers } = item;
  return (
    <article className={cn(CARD, "group/card transition-shadow hover:shadow-md")}>
      <CardHead klass={klass} href={classHref(klass.id)} lines={[klass.scheduleNote]} />
      <p className="line-clamp-3 px-5 text-sm">{klass.summary}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-5 pt-4 text-sm text-muted-foreground">
        <span className="flex min-w-0 items-center gap-2">
          {teachers[0] && <UserAvatar avatar={teachers[0].avatar} size="xs" />}
          <span className="truncate">{names(teachers) || "Club advisor"}</span>
        </span>
        <span className="flex items-center gap-1.5">
          <Users aria-hidden className="size-4" />
          {seatsLabel(item)}
        </span>
      </div>
      <p aria-hidden className="flex items-center gap-1 border-t border-border/70 bg-muted/40 px-5 py-3 text-sm font-medium text-primary">
        About this class
        <ArrowRight className="size-4 transition-transform group-hover/card:translate-x-0.5 motion-reduce:transition-none" />
      </p>
    </article>
  );
}
