import { Archive, EyeOff } from "lucide-react";
import { notFound } from "next/navigation";
import { RefreshAt } from "@/components/shared/refresh-at";
import { RefreshOnTabChange } from "@/components/shared/refresh-on-tab-change";
import { requireUser } from "@/lib/auth/session";
import { Notice } from "@/modules/classes/student/components/bits";
import { ClassHeader } from "@/modules/classes/student/components/class-header";
import { ForgetOldCopies } from "@/modules/classes/student/components/forget-old-copies";
import { getClassNav, getClassView } from "@/modules/classes/student/queries";
import { nextRefreshAt } from "@/modules/classes/student/service";

/**
 * Class header and tabs, shared by every page of the class. Someone who may join but hasn't only gets the page
 * itself, which then is "About this class".
 */
export default async function ClassLayout({ children, params }: LayoutProps<"/classes/[classId]">) {
  const [user, { classId }] = await Promise.all([requireUser(), params]);
  const view = await getClassView(user, classId);
  if (!view) notFound();
  if (view.kind === "about") return children;

  const now = new Date();
  const nav = await getClassNav(user, classId, now);
  if (!nav) notFound();
  const { klass } = view;
  const staff = view.kind === "staff";

  return (
    <>
      <ForgetOldCopies />
      <RefreshOnTabChange />
      <RefreshAt at={nextRefreshAt(nav.next ? [nav.next] : [], now)?.toISOString() ?? null} />
      <ClassHeader
        klass={{ id: klass.id, title: klass.title, emoji: klass.emoji, tone: klass.tone, scheduleNote: klass.scheduleNote }}
        teachers={new Intl.ListFormat("en-US").format(nav.teachers.map((teacher) => teacher.displayName))}
        staff={staff}
        todos={staff ? 0 : nav.todos}
        missing={nav.missing}
        live={nav.live}
      />
      {klass.status === "archived" && (
        <Notice icon={Archive} title="This class has ended" className="mb-6 sm:mb-8">
          {staff ? "Students can still look back at everything here." : "Everything stays here for you to look back on. Nothing new can be turned in."}
        </Notice>
      )}
      {klass.status === "draft" && (
        <Notice icon={EyeOff} kind="warning" title="This class is a draft" className="mb-6 sm:mb-8">
          Only its teachers can see it. Students can join once you publish it from Manage.
        </Notice>
      )}
      {children}
    </>
  );
}
