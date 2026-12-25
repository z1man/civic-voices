import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, CircleCheck, GraduationCap, Settings2, Users } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { toJoinCode } from "@/modules/classes/service";
import { Fact, Notice } from "@/modules/classes/student/components/bits";
import { seatsLabel } from "@/modules/classes/student/components/class-cards";
import { JoinClassButton, JoinCodeForm } from "@/modules/classes/student/components/membership";
import { previewClassByCode, type JoinPreview } from "@/modules/classes/student/mutations";
import { classHref, manageHref } from "@/modules/classes/student/service";

export const metadata: Metadata = { title: "Join a class" };

/** The class behind a code, before anyone joins: what it is, who teaches it, when it meets. */
function Preview({ found, code }: { found: Extract<JoinPreview, { status: "found" }>; code: string }) {
  const { preview, member } = found;
  const { klass, teachers, gate } = preview;
  const t = tone(klass.tone);
  return (
    <article className="overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-foreground/8">
      <header className={cn("flex items-center gap-4 px-5 py-5 sm:px-8 sm:py-6", t.softBg)}>
        <Emoji name={klass.emoji} size={52} decorative className="shrink-0" />
        <div className="min-w-0">
          <p className={cn("text-xs font-semibold tracking-[0.12em] uppercase", t.text)}>Class code {code}</p>
          <h2 className="font-display text-2xl leading-tight font-semibold sm:text-3xl">{klass.title}</h2>
        </div>
      </header>
      <div className="grid gap-5 px-5 py-6 sm:px-8">
        <p className="text-[1.0625rem] leading-relaxed">{klass.summary}</p>
        <dl className="grid gap-3 text-sm">
          {teachers.length > 0 && (
            <Fact icon={GraduationCap} label="Teachers" chips>
              <span className="flex flex-wrap gap-x-4 gap-y-2">
                {teachers.map((teacher) => (
                  <UserChip key={teacher.id} user={teacher} showRole />
                ))}
              </span>
            </Fact>
          )}
          {klass.scheduleNote && (
            <Fact icon={CalendarDays} label="Schedule">
              {klass.scheduleNote}
            </Fact>
          )}
          <Fact icon={Users} label="Size">
            {seatsLabel(preview)}
          </Fact>
        </dl>

        {member ? (
          <div className="grid gap-3 rounded-xl bg-leaf-soft p-4 ring-1 ring-leaf/30 sm:flex sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 font-medium">
              <CircleCheck aria-hidden className="size-5 text-leaf-ink" />
              {member === "teacher" ? "You teach this class." : "You're already in this class."}
            </p>
            <Button asChild>
              <Link href={member === "teacher" ? manageHref(klass.id) : classHref(klass.id)}>
                {member === "teacher" ? "Manage" : "Open class"}
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        ) : gate.ok ? (
          <div className="grid gap-3 sm:justify-items-start">
            <JoinClassButton classId={klass.id} code={code} />
            <p className="text-sm text-muted-foreground">
              Your teachers and classmates will see that you joined. Your work, scores, and attendance stay
              between you, your teachers, and {CLUB.advisor.name}.
            </p>
          </div>
        ) : (
          <Notice icon={Users} kind="warning" title="You can't join right now">
            {gate.reason}
          </Notice>
        )}
      </div>
    </article>
  );
}

export default async function JoinClassPage({ searchParams }: PageProps<"/classes/join">) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const header = (description?: string) => (
    <PageHeader
      size="compact"
      breadcrumb={[{ label: "Classes", href: "/classes" }, { label: "Join a class" }]}
      title="Join a class"
      description={description}
      emoji="school"
      tone="grape"
    />
  );

  if (!can(user, "rewards.earn") || can(user, "classes.manage_all")) {
    const advisor = can(user, "classes.manage_all");
    return (
      <>
        {header()}
        <EmptyState
          icon={advisor ? Settings2 : undefined}
          emoji={advisor ? undefined : "school"}
          tone="grape"
          title={advisor ? "You already run every class" : "Classes are for club members"}
          description={
            advisor ? "As the advisor you can open any class from the console, so there's nothing to join." : "Guests are welcome to look around the rest of the club."
          }
          action={
            <Button asChild size="lg" variant="outline">
              <Link href={advisor ? "/admin/classes" : "/classes"}>{advisor ? "Manage classes" : "Back to classes"}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const typed = typeof query.code === "string" ? query.code : "";
  const found = typed ? await previewClassByCode(user, typed) : null;
  const code = toJoinCode(typed);
  const preview = found?.status === "found" && code ? { found, code } : null;

  return (
    <>
      {header(preview ? "Check that this is the class you mean." : "Enter the code your teacher shared. Scanning their QR code fills it in.")}
      <div className="mx-auto grid max-w-2xl gap-6">
        {preview ? (
          <>
            <Preview {...preview} />
            <p className="text-center text-sm text-muted-foreground">
              Not the class you expected?{" "}
              <Link href="/classes/join" className="font-medium text-primary underline underline-offset-4">
                Enter another code
              </Link>
            </p>
          </>
        ) : (
          <section aria-label="Enter your code" className="rounded-2xl bg-card px-5 py-8 shadow-sm ring-1 ring-foreground/8 sm:px-10 sm:py-10">
            <JoinCodeForm code={typed} error={found?.status === "refused" ? found.reason : null} />
          </section>
        )}
      </div>
    </>
  );
}
