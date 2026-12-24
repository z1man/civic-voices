import "server-only";
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { formatDay, formatSpan } from "@/lib/dates";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { safeAppPath } from "@/lib/text";
import { openLibraryHrefs } from "./availability";
import { ASSIGNMENT_KIND_META, isLibraryKind, MATERIAL_META } from "./constants";
import { classesAssignments, classesClasses, classesMaterials, classesSessions } from "./schema";
import { loadMyClasses, type MyClass } from "./student/queries";
import { assignmentHref, classHref, materialHref, sessionHref } from "./student/service";

/**
 * Site search over classes. Members find open classes and the ones they are in; everything inside a class (sessions,
 * assignments, materials) only turns up for the people in it. The advisor runs every class, so nothing is hidden there.
 * Submissions, grades and attendance are never searchable.
 */

type Scope = { all: boolean; mine: MyClass[]; ids: string[] };

async function scopeOf(viewer: SessionUser): Promise<Scope> {
  const mine = await loadMyClasses(viewer);
  return { all: can(viewer, "classes.manage_all"), mine, ids: mine.map(({ klass }) => klass.id) };
}

const inScope = ({ all, ids }: Scope) => (all ? undefined : inArray(classesClasses.id, ids));
const isEmpty = ({ all, ids }: Scope) => !all && ids.length === 0;

const classes: SearchSource = {
  type: "class",
  label: "Classes",
  tone: "grape",
  async search(viewer, query, limit) {
    const scope = await scopeOf(viewer);
    const open = and(eq(classesClasses.status, "active"), eq(classesClasses.enrollment, "open"));
    const visible = scope.all ? undefined : scope.ids.length ? or(inScope(scope), open) : open;
    const rows = await db
      .select({
        id: classesClasses.id,
        title: classesClasses.title,
        summary: classesClasses.summary,
        description: classesClasses.description,
        scheduleNote: classesClasses.scheduleNote,
        status: classesClasses.status,
        emoji: classesClasses.emoji,
      })
      .from(classesClasses)
      .where(and(visible, matchesAll(query, [classesClasses.title, classesClasses.summary, classesClasses.description])))
      .orderBy(titleRank(classesClasses.title, query), asc(classesClasses.title))
      .limit(limit);
    const roles = new Map(scope.mine.map(({ klass, as }) => [klass.id, as]));
    return rows.map((klass) => {
      const as = roles.get(klass.id);
      const place = klass.status === "archived" ? "Past class" : as === "teacher" ? "You teach this" : as === "student" ? "Your class" : null;
      return {
        id: klass.id,
        title: klass.title,
        excerpt: matchExcerpt(`${klass.summary}\n\n${klass.description}`, query),
        href: classHref(klass.id),
        meta: [place ?? (scope.all ? null : "Open to join"), klass.scheduleNote].filter(Boolean).join(" · ") || null,
        emoji: klass.emoji,
      };
    });
  },
};

const sessions: SearchSource = {
  type: "class-session",
  label: "Class sessions",
  tone: "grape",
  async search(viewer, query, limit) {
    const scope = await scopeOf(viewer);
    if (isEmpty(scope)) return [];
    const rows = await db
      .select({
        id: classesSessions.id,
        title: classesSessions.title,
        plan: classesSessions.plan,
        recap: classesSessions.recap,
        startsAt: classesSessions.startsAt,
        endsAt: classesSessions.endsAt,
        klass: { id: classesClasses.id, title: classesClasses.title, emoji: classesClasses.emoji },
      })
      .from(classesSessions)
      .innerJoin(classesClasses, eq(classesClasses.id, classesSessions.classId))
      .where(
        and(
          inScope(scope),
          eq(classesSessions.status, "scheduled"),
          matchesAll(query, [classesSessions.title, classesSessions.plan, classesSessions.recap]),
        ),
      )
      .orderBy(titleRank(classesSessions.title, query), desc(classesSessions.startsAt))
      .limit(limit);
    return rows.map(({ klass, ...session }) => ({
      id: session.id,
      title: session.title,
      excerpt: matchExcerpt(`${session.recap}\n\n${session.plan}`, query),
      href: sessionHref(klass.id, session.id),
      meta: `${klass.title} · ${formatSpan(session.startsAt, session.endsAt)}`,
      emoji: klass.emoji,
    }));
  },
};

const assignments: SearchSource = {
  type: "assignment",
  label: "Assignments",
  tone: "berry",
  async search(viewer, query, limit) {
    const scope = await scopeOf(viewer);
    if (isEmpty(scope)) return [];
    const rows = await db
      .select({
        id: classesAssignments.id,
        title: classesAssignments.title,
        instructions: classesAssignments.instructions,
        kind: classesAssignments.kind,
        dueAt: classesAssignments.dueAt,
        klass: { id: classesClasses.id, title: classesClasses.title },
      })
      .from(classesAssignments)
      .innerJoin(classesClasses, eq(classesClasses.id, classesAssignments.classId))
      .where(
        and(
          inScope(scope),
          ne(classesAssignments.status, "draft"),
          matchesAll(query, [classesAssignments.title, classesAssignments.instructions]),
        ),
      )
      .orderBy(titleRank(classesAssignments.title, query), desc(classesAssignments.createdAt))
      .limit(limit);
    return rows.map(({ klass, ...assignment }) => ({
      id: assignment.id,
      title: assignment.title,
      excerpt: matchExcerpt(assignment.instructions, query),
      href: assignmentHref(klass.id, assignment.id),
      meta: `${klass.title} · ${assignment.dueAt ? `Due ${formatDay(assignment.dueAt)}` : "No due date"}`,
      emoji: ASSIGNMENT_KIND_META[assignment.kind].emoji,
    }));
  },
};

const materials: SearchSource = {
  type: "class-material",
  label: "Class materials",
  tone: "grape",
  async search(viewer, query, limit) {
    const scope = await scopeOf(viewer);
    if (isEmpty(scope)) return [];
    const rows = await db
      .select({
        id: classesMaterials.id,
        title: classesMaterials.title,
        description: classesMaterials.description,
        body: classesMaterials.body,
        kind: classesMaterials.kind,
        href: classesMaterials.href,
        klass: { id: classesClasses.id, title: classesClasses.title },
      })
      .from(classesMaterials)
      .innerJoin(classesClasses, eq(classesClasses.id, classesMaterials.classId))
      .where(and(inScope(scope), matchesAll(query, [classesMaterials.title, classesMaterials.description, classesMaterials.body])))
      .orderBy(titleRank(classesMaterials.title, query), asc(classesMaterials.position))
      // Some may point to something that isn't published anymore, so look at more than we need.
      .limit(limit * 4);
    const open = await openLibraryHrefs(rows);
    return rows.filter(({ kind, href }) => !isLibraryKind(kind) || open.has(href ?? "")).slice(0, limit).map(({ klass, ...material }) => ({
      id: material.id,
      title: material.title,
      excerpt: matchExcerpt(`${material.description}\n\n${material.body}`, query),
      href: safeAppPath(material.href ?? "") ?? materialHref(klass.id, material.id),
      meta: `${klass.title} · ${MATERIAL_META[material.kind].label}`,
      emoji: MATERIAL_META[material.kind].emoji,
    }));
  },
};

export const searchSources: SearchSource[] = [classes, sessions, assignments, materials];
