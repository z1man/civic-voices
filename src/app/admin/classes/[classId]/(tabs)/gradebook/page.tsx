import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { scoreText, STAFF_WORK_META } from "@/modules/classes/staff/logic";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getGradebook, type Gradebook, type GradebookCell } from "@/modules/classes/staff/queries";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/gradebook">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Gradebook · ${klass.title}` };
}

const percent = (value: number | null) => (value === null ? "–" : `${value}%`);

/** What a cell says, and whether there is work behind it to open. */
function describe(cell: GradebookCell): { text: string; label: string; className?: string; open: boolean } {
  const label = STAFF_WORK_META[cell.state].label;
  switch (cell.state) {
    case "returned":
      return { text: cell.score === null ? "Returned" : scoreText(cell.score), label, className: cell.score === null ? "text-muted-foreground" : "font-semibold", open: true };
    case "graded":
      return { text: cell.score === null ? "Not returned" : scoreText(cell.score), label, className: "font-semibold underline decoration-sky decoration-dotted decoration-2 underline-offset-4", open: true };
    case "turned_in":
    case "late":
      return { text: "To grade", label, className: "rounded-full bg-sun-strong px-2 py-0.5 text-xs font-semibold text-on-sun", open: true };
    case "missing":
      return { text: "Missing", label, className: "text-xs font-semibold text-coral-ink", open: false };
    case "taken_back":
      return { text: "Taken back", label, className: "text-xs text-muted-foreground", open: false };
    default:
      return { text: "–", label, className: "text-muted-foreground", open: false };
  }
}

const CELL = "border-b border-border/70 px-3 py-2.5 text-center tabular-nums";
/** Stays in place while the scores scroll sideways. */
const STICKY = "sticky left-0 z-10 bg-card shadow-[1px_0_0_var(--border)]";

function Table({ book }: { book: Gradebook }) {
  const base = `/admin/classes/${book.klass.id}/assignments`;
  return (
    <div
      role="region"
      aria-label="Scores by student and assignment"
      tabIndex={0}
      className="relative overflow-x-auto rounded-xl bg-card shadow-xs ring-1 ring-foreground/8 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="align-bottom">
            <th scope="col" className={cn(STICKY, "border-b border-border/70 min-w-38 px-4 py-2.5 text-left font-medium @2xl:min-w-56 sm:px-5")}>
              Student
            </th>
            <th scope="col" className={cn(CELL, "font-medium")}>
              Average
            </th>
            {book.assignments.map((assignment) => (
              <th key={assignment.id} scope="col" className={cn(CELL, "min-w-28 font-medium")}>
                <Link
                  href={`${base}/${assignment.id}`}
                  title={assignment.title}
                  className="mx-auto line-clamp-2 max-w-36 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {assignment.title}
                </Link>
                <span className="mt-0.5 block text-xs font-normal whitespace-nowrap text-muted-foreground">
                  {assignment.points ? `${assignment.points} pts` : "No score"}
                  {assignment.dueAt && ` · ${formatClub(assignment.dueAt, "MMM d")}`}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {book.rows.map((row) => (
            <tr key={row.userId} className="group">
              <th scope="row" className={cn(STICKY, "border-b border-border/70 px-4 py-2.5 text-left font-medium group-hover:bg-muted sm:px-5")}>
                <span className="flex items-center gap-2.5">
                  <UserAvatar avatar={row.avatar} size="xs" className="@max-2xl:hidden" />
                  <span className="grid min-w-0">
                    <span className="max-w-28 truncate @2xl:max-w-44">{row.displayName}</span>
                    <span className="max-w-28 truncate text-xs font-normal text-muted-foreground @2xl:max-w-44">@{row.username}</span>
                  </span>
                </span>
              </th>
              <td className={cn(CELL, "font-semibold group-hover:bg-muted/50")}>{percent(row.average)}</td>
              {row.cells.map((cell, index) => {
                const assignment = book.assignments[index];
                const { text, label, className, open } = describe(cell);
                return (
                  <td key={assignment.id} className={cn(CELL, "group-hover:bg-muted/50")}>
                    {open ? (
                      <Link
                        href={`${base}/${assignment.id}/grade/${row.userId}`}
                        aria-label={`${text === "To grade" ? label : `${text}, ${label.toLowerCase()}`}. Open ${row.displayName}'s ${assignment.title}`}
                        className={cn("inline-block min-w-8 rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50", className, text === "To grade" && "hover:bg-sun/85 hover:text-on-sun")}
                      >
                        {text}
                      </Link>
                    ) : (
                      <span className={className}>
                        <span aria-hidden={text === "–" || undefined}>{text}</span>
                        {text === "–" && <span className="sr-only">{label}</span>}
                        {cell.missing && cell.state !== "missing" && <span className="block font-semibold text-coral-ink">Missing</span>}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={cn(STICKY, "bg-muted px-4 py-3 text-left font-medium sm:px-5")}>
              Class average
            </th>
            <td className="bg-muted px-3 py-3 text-center font-semibold tabular-nums">{percent(book.average)}</td>
            {book.assignments.map((assignment) => (
              <td key={assignment.id} className="bg-muted px-3 py-3 text-center tabular-nums">
                {percent(assignment.average)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default async function GradebookPage({ params }: PageProps<"/admin/classes/[classId]/gradebook">) {
  const { classId } = await params;
  const { viewer } = await managedClass(classId);
  const book = await getGradebook(viewer, classId);
  const base = `/admin/classes/${book.klass.id}`;
  const empty = book.rows.length === 0 ? "students" : book.assignments.length === 0 ? "assignments" : null;
  return (
    <Section
      id="gradebook"
      title="Gradebook"
      description="Averages weigh each score by its points. Only returned scores count, so students see the same numbers."
      actions={
        !empty && (
          <Button asChild variant="outline">
            <a href={`${base}/gradebook.csv`} download>
              <Download aria-hidden data-icon="inline-start" />
              Download CSV
            </a>
          </Button>
        )
      }
    >
      {empty ? (
        <EmptyState
          emoji="bar-chart"
          tone="grape"
          level={3}
          title={empty === "students" ? "No students yet" : "Nothing to grade yet"}
          description={empty === "students" ? "Add students, and their scores line up here." : "Publish an assignment, and it gets a column here."}
          action={
            <Button asChild variant="outline">
              <Link href={`${base}/${empty === "students" ? "people" : "assignments"}`}>{empty === "students" ? "Go to People" : "Go to Assignments"}</Link>
            </Button>
          }
        />
      ) : (
        <>
          <Table book={book} />
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground underline decoration-sky decoration-dotted decoration-2 underline-offset-4">Dotted</span> scores are saved but not returned: only
            teachers see them, and they don&apos;t count yet. The CSV has names, usernames, returned scores, and attendance.
          </p>
        </>
      )}
    </Section>
  );
}
