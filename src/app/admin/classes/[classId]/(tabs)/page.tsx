import type { Metadata } from "next";
import Link from "next/link";
import { typedOrigin } from "@/lib/site-address";
import { qrMatrix } from "@/modules/admin/qr";
import { CLASS_STATUS_META } from "@/modules/classes/constants";
import { JoinCard } from "@/modules/classes/staff/components/join-card";
import { CARD, NextSessionCard, OverviewStats, SetupPanel, WaitingPanel } from "@/modules/classes/staff/components/overview-panels";
import { ArchiveClassButton, PublishClassButton, ReopenClassButton } from "@/modules/classes/staff/components/status-actions";
import { UpdatesPanel } from "@/modules/classes/staff/components/updates-panel";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getOverview } from "@/modules/classes/staff/queries";
import { siteOrigin } from "@/modules/meetings/origin";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: klass.title };
}

function SideCard({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <h2 id={id} className="mb-4 font-display text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function ClassOverviewPage({ params }: PageProps<"/admin/classes/[classId]">) {
  const { classId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  const now = new Date();
  const [overview, origin] = await Promise.all([getOverview(viewer, classId, { now }), siteOrigin()]);
  const { klass, stats, course } = overview;
  const draft = klass.status === "draft";
  const joinUrl = `${origin}/classes/join?code=${klass.joinCode}`;

  return (
    <div className="grid grid-cols-1 gap-8 @4xl:grid-cols-12">
      <div className="min-w-0 space-y-8 @4xl:col-span-8">
        {draft ? (
          <SetupPanel
            overview={overview}
            publish={<PublishClassButton classId={klass.id} title={klass.title} students={stats.students} enrollment={klass.enrollment} />}
          />
        ) : (
          <>
            <OverviewStats stats={stats} />
            <WaitingPanel overview={overview} />
          </>
        )}
        <UpdatesPanel classId={klass.id} updates={overview.updates} draft={draft} readOnly={readOnly} />
      </div>

      <div className="min-w-0 space-y-5 @4xl:col-span-4">
        {!readOnly && (
          <SideCard id="next-title" title="Next session">
            <NextSessionCard session={overview.nextSession} classId={klass.id} tone={klass.tone} now={now} />
          </SideCard>
        )}
        {!readOnly && (
          <SideCard id="join-title" title={klass.enrollment === "closed" ? "Who can join" : "Invite students"}>
            {klass.enrollment === "closed" ? (
              <p className="text-sm text-muted-foreground">
                Only teachers can add students, so there&apos;s no code to share. Add them on the{" "}
                <Link href={`/admin/classes/${klass.id}/people`} className="font-medium text-primary underline underline-offset-4">
                  People
                </Link>{" "}
                tab, or turn on the class code in{" "}
                <Link href={`/admin/classes/${klass.id}/settings`} className="font-medium text-primary underline underline-offset-4">
                  Settings
                </Link>
                .
              </p>
            ) : (
              <JoinCard
                classId={klass.id}
                title={klass.title}
                code={klass.joinCode}
                url={joinUrl}
                typedUrl={`${typedOrigin(origin)}/classes/join`}
                qr={qrMatrix(joinUrl)}
                draft={draft}
              />
            )}
          </SideCard>
        )}
        {!draft && (
          <SideCard id="status-title" title="Class status">
            <p className="text-sm">
              <span className="font-semibold">{CLASS_STATUS_META[klass.status].label}.</span>{" "}
              <span className="text-muted-foreground">{CLASS_STATUS_META[klass.status].hint}</span>
            </p>
            <div className="mt-4">
              {readOnly ? (
                <ReopenClassButton classId={klass.id} title={klass.title} />
              ) : (
                <ArchiveClassButton classId={klass.id} title={klass.title} waiting={stats.waiting} />
              )}
            </div>
          </SideCard>
        )}
        {course && (
          <p className="px-1 text-sm text-muted-foreground">
            This class follows{" "}
            <Link href={`/learn/${course.slug}`} className="font-medium text-primary underline-offset-4 hover:underline">
              {course.title}
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  );
}
