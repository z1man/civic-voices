import { BookOpen, CalendarDays, GraduationCap, Users } from "lucide-react";
import Link from "next/link";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import type { ClassPreview } from "../queries";
import { Fact, Notice, PANEL } from "./bits";
import { seatsLabel } from "./class-cards";
import { JoinClassButton } from "./membership";

/** "About this class": an open class for someone who hasn't joined. Rooms, materials and names stay inside. */
export function AboutClass({ preview, cantJoin }: { preview: ClassPreview; /** Why this account can't join. */ cantJoin: string | null }) {
  const { klass, teachers, course, gate } = preview;
  const reason = cantJoin ?? (gate.ok ? null : gate.reason);
  const described = klass.description.trim() !== "";
  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Classes", href: "/classes" }, { label: klass.title }]}
        eyebrow="About this class"
        title={klass.title}
        description={klass.summary}
        emoji={klass.emoji}
        tone={klass.tone}
        actions={!reason && <JoinClassButton classId={klass.id} />}
      />
      {reason && (
        <Notice icon={Users} kind="warning" title="You can't join this class right now" className="mb-8">
          {reason}
        </Notice>
      )}
      <div className={cn("grid items-start gap-8", described ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : "max-w-xl")}>
        {described && (
          <Section id="about" title="What it's about">
            <div className={`${PANEL} sm:p-6`}>
              <Markdown source={klass.description} />
            </div>
          </Section>
        )}
        <section aria-labelledby="facts-title" className={PANEL}>
          <h2 id="facts-title" className="font-display text-lg font-semibold">
            At a glance
          </h2>
          <dl className="mt-4 grid gap-4 text-sm">
            {klass.scheduleNote && (
              <Fact icon={CalendarDays} label="Schedule">
                {klass.scheduleNote}
              </Fact>
            )}
            <Fact icon={GraduationCap} label="Teachers" chips>
              {teachers.length > 0 ? (
                <span className="grid gap-2">
                  {teachers.map((teacher) => (
                    <UserChip key={teacher.id} user={teacher} showUsername={false} showRole />
                  ))}
                </span>
              ) : (
                "The club advisor"
              )}
            </Fact>
            <Fact icon={Users} label="Size">
              {seatsLabel(preview)}
            </Fact>
            {course && (
              <Fact icon={BookOpen} label="Course">
                Follows{" "}
                <Link href={course.href} className="font-medium text-primary underline underline-offset-4">
                  {course.title}
                </Link>
              </Fact>
            )}
          </dl>
          <p className="mt-4 border-t border-border/70 pt-4 text-sm text-muted-foreground">
            The room, materials, and assignments open up once you join. Your work and scores stay between you, your teachers, and {CLUB.advisor.name}.
          </p>
        </section>
      </div>
    </>
  );
}
