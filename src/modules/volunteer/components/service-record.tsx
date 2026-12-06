import { LogoMark } from "@/components/site/logo";
import { CLUB } from "@/config/club";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ServiceRecord } from "../queries";
import { formatDay, formatHours, hoursLabel, schoolYearLabel } from "../service";

const EYEBROW = "text-[0.625rem] font-bold tracking-[0.18em] text-midnight/60 uppercase";

/**
 * The printable service record: approved hours grouped by organization, totals, the reviewing
 * advisor and signature lines. Fixed ink-on-paper colors in light and dark mode (and in print).
 * Shows the member's display name and grade only — never a username, email or account id.
 */
export function ServiceRecordSheet({
  record,
  member,
  generatedAt,
}: {
  record: ServiceRecord;
  member: { displayName: string; grade: number | null };
  generatedAt: Date;
}) {
  const period = record.year ? schoolYearLabel(record.year) : "All approved service";
  const range = record.firstDay && record.lastDay
    ? record.firstDay === record.lastDay
      ? formatDay(record.firstDay)
      : `${formatDay(record.firstDay)} – ${formatDay(record.lastDay)}`
    : "—";
  return (
    <article
      aria-label="Volunteer service record"
      className={cn(
        "service-record mx-auto w-full max-w-3xl overflow-hidden rounded-2xl bg-white text-midnight shadow-lg ring-1 ring-black/10",
        "[print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:max-w-none print:rounded-none print:shadow-none print:ring-0",
      )}
    >
      <header className="flex items-center justify-between gap-4 bg-midnight px-5 py-4 text-paper sm:px-8">
        <span className="flex items-center gap-2.5">
          <LogoMark variant="paper" className="size-8" />
          <span className="font-display text-lg leading-none font-semibold tracking-tight">
            Civic <em className="font-medium text-sun">Voices</em>
          </span>
        </span>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[0.625rem] font-bold tracking-[0.16em] text-sun uppercase">Service record</span>
      </header>

      <div className="px-5 py-6 sm:px-8 sm:py-8">
        <p className={EYEBROW}>Volunteer service record · {CLUB.school}</p>
        <h2 className="mt-1.5 font-display text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-3xl">{member.displayName}</h2>
        <p className="mt-1 text-sm text-midnight/70">
          {member.grade ? `Grade ${member.grade} · ` : ""}
          {CLUB.name} member · {period}
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-x-3 gap-y-4 border-y border-midnight/15 py-4 sm:grid-cols-3 sm:gap-6 print:grid-cols-3">
          <div>
            <dt className={EYEBROW}>Approved hours</dt>
            <dd className="mt-1 font-display text-2xl leading-none font-semibold tabular-nums sm:text-3xl">{formatHours(record.totalHours)}</dd>
          </div>
          <div>
            <dt className={EYEBROW}>Organizations</dt>
            <dd className="mt-1 font-display text-2xl leading-none font-semibold tabular-nums sm:text-3xl">{record.groups.length}</dd>
          </div>
          <div className="col-span-2 sm:col-span-1 print:col-span-1">
            <dt className={EYEBROW}>Dates</dt>
            <dd className="mt-1.5 text-sm leading-snug font-semibold">{range}</dd>
          </div>
        </dl>

        {record.groups.map((group) => (
          <section key={group.key} aria-label={group.organization} className="mt-7 break-inside-avoid">
            <h3 className="flex items-baseline justify-between gap-4 font-display text-lg leading-snug font-semibold">
              <span className="min-w-0 break-words">{group.organization}</span>
              <span className="shrink-0 text-base tabular-nums">{hoursLabel(group.hours)}</span>
            </h3>
            <table className="mt-2 w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-midnight/60">
                  <th scope="col" className={cn(EYEBROW, "w-28 py-1.5 pr-3 sm:w-32")}>Date</th>
                  <th scope="col" className={cn(EYEBROW, "py-1.5 pr-3")}>Activity</th>
                  <th scope="col" className={cn(EYEBROW, "w-16 py-1.5 text-right")}>Hours</th>
                </tr>
              </thead>
              <tbody>
                {group.entries.map((entry) => (
                  <tr key={entry.id} className="border-t border-midnight/10 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{formatDay(entry.servedOn)}</td>
                    <td className="py-2 pr-3 break-words">{entry.activity}</td>
                    <td className="py-2 text-right tabular-nums">{formatHours(entry.hours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}

        <p className="mt-7 flex items-baseline justify-between gap-4 border-t-2 border-midnight pt-3 font-semibold">
          <span>Total approved service</span>
          <span className="font-display text-xl tabular-nums">{hoursLabel(record.totalHours)}</span>
        </p>

        <footer className="mt-10 grid gap-8 text-xs leading-relaxed text-midnight/70 sm:grid-cols-[minmax(0,1fr)_14rem] print:grid-cols-[minmax(0,1fr)_14rem]">
          <p>
            Each entry was logged by the member and approved by the {CLUB.name} club advisor in the club&apos;s member site.
            {record.reviewers.length ? ` Reviewed by ${record.reviewers.join(", ")}.` : ""}{" "}
            {`${CLUB.name} meets at ${CLUB.school}, ${CLUB.city}.`} Generated {formatClub(generatedAt, "MMMM d, yyyy")}.
          </p>
          <div className="grid gap-6">
            <div>
              <div className="h-8 border-b border-midnight/50" />
              <p className="mt-1">Club advisor signature</p>
            </div>
            <div>
              <div className="h-8 border-b border-midnight/50" />
              <p className="mt-1">Date</p>
            </div>
          </div>
        </footer>
      </div>
    </article>
  );
}
