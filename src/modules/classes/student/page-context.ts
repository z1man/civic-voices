import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { getClassView, type ClassView } from "./queries";
import { classHref } from "./service";

type Params = Promise<{ classId: string }>;

export type ClassPageContext = {
  user: SessionUser;
  classId: string;
  view: ClassView;
  /** Enrolled, rather than a teacher having a look. */
  student: boolean;
  now: Date;
};

/**
 * Opens a page inside a class. Every page asks for itself, because the layout around it isn't rendered again when
 * someone moves between tabs. Whoever could still join goes to the class's own page first.
 */
export async function openClassPage(params: Params): Promise<ClassPageContext> {
  const [user, { classId }] = await Promise.all([requireUser(), params]);
  const view = await getClassView(user, classId);
  if (!view) notFound();
  if (view.kind === "about") redirect(classHref(classId));
  return { user, classId, view, student: view.kind === "student", now: new Date() };
}

/** Browser tab title: "Sessions · Speak Up Lab". Gives nothing away to someone who can't open the class. */
export async function classPageTitle(params: Params, find?: (user: SessionUser, classId: string) => Promise<string | null | undefined>): Promise<string> {
  const [user, { classId }] = await Promise.all([getCurrentUser(), params]);
  const view = user && (await getClassView(user, classId));
  if (!user || !view) return "Class";
  const page = view.kind === "about" ? null : await find?.(user, classId);
  return page ? `${page} · ${view.klass.title}` : view.klass.title;
}
