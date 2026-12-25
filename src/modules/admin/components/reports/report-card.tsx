import Link from "next/link";
import { Flag, History, UserRound } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import type { ReportView } from "@/lib/moderation/queue";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { humanizeType, plural } from "../../service";
import type { UserBasics } from "../../queries";
import { ContentPreview, PreviewText } from "../moderation/content-preview";
import { ReportActions } from "./report-actions";

const STATUS: Record<ReportView["status"], { label: string; className: string }> = {
  open: { label: "Open", className: "bg-coral-soft text-coral-ink ring-coral/35" },
  resolved: { label: "Resolved", className: "bg-leaf-soft text-leaf-ink ring-leaf/30" },
  dismissed: { label: "Dismissed", className: "bg-muted text-muted-foreground ring-foreground/10" },
};

const EYEBROW = "text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

function ReportedMember({ member, canManageUsers }: { member: UserBasics; canManageUsers: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <UserAvatar avatar={member.avatar} size="md" role={member.role} />
        <div className="min-w-0">
          <p className="truncate text-[0.9375rem] font-semibold">
            {member.displayName} <span className="font-normal text-muted-foreground">@{member.username}</span>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <RoleBadge role={member.role} />
            {member.banned && (
              <span className="inline-flex h-5 items-center rounded-full bg-coral-soft px-2 text-[0.6875rem] font-semibold text-coral-ink">Paused</span>
            )}
          </div>
        </div>
      </div>
      {canManageUsers && (
        <Link
          href={`/admin/users?q=${encodeURIComponent(member.username)}`}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Open in Members
        </Link>
      )}
    </div>
  );
}

/** The words that were reported, when the author changed, deleted or took them back afterwards. */
function OriginalContent({ original, gone }: { original: NonNullable<ReportView["original"]>; gone: boolean }) {
  return (
    <div>
      <p className="flex items-start gap-2 text-sm font-medium text-coral-ink">
        <History aria-hidden className="mt-0.5 size-4 shrink-0" />
        {gone ? "It was deleted or taken back after it was reported. This is what it said:" : "It was changed after it was reported. This is what it said:"}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        by <span className="font-medium text-foreground">{original.authorName || "a member"}</span>
      </p>
      <p className="mt-1 text-base leading-snug font-semibold break-words text-foreground">{original.title || "Untitled"}</p>
      {original.text && <PreviewText text={original.text} />}
    </div>
  );
}

/** One confidential report with a preview of what was reported and the actions to close it. */
export function ReportCard({
  report,
  reportedMember,
  canManageUsers,
}: {
  report: ReportView;
  reportedMember: UserBasics | null;
  /** The advisor: sees who filed the report and can jump to the member. Student leaders don't see reporters. */
  canManageUsers: boolean;
}) {
  const isUserReport = report.targetType === "user";
  const status = STATUS[report.status];
  const canHide = !!report.item && report.item.status !== "hidden";
  const reporter = !canManageUsers ? "a member" : report.reporter ? `${report.reporter.displayName} (@${report.reporter.username})` : "a former member";

  return (
    <article
      aria-labelledby={`report-${report.id}`}
      className={cn("rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5", report.status === "open" && "ring-coral/25")}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-coral-soft">
            <Flag className="size-4 text-coral-ink" />
          </span>
          <div>
            <h3 id={`report-${report.id}`} className="text-[0.9375rem] leading-snug font-semibold">
              {report.reasonLabel}
            </h3>
            <p className="text-xs text-muted-foreground">
              Reported <RelativeTime date={report.createdAt} /> by {reporter}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
            status.className,
          )}
        >
          {status.label}
        </span>
      </div>

      {report.details && (
        <blockquote className="mt-3 border-l-2 border-coral/50 pl-3 text-sm break-words whitespace-pre-line text-foreground/85">
          {report.details}
        </blockquote>
      )}

      <div className="mt-4 rounded-lg bg-muted/40 p-3.5 ring-1 ring-foreground/6">
        <p className={cn(EYEBROW, "mb-2")}>{isUserReport ? "Reported member" : "Reported content"}</p>
        {report.original && <OriginalContent original={report.original} gone={!report.item} />}
        {report.original && report.item && <p className={cn(EYEBROW, "mt-4 mb-2 border-t border-border/70 pt-3")}>What it says now</p>}
        {report.item ? (
          <ContentPreview item={report.item} sourceLabel={report.sourceLabel ?? humanizeType(report.targetType)} showStatus />
        ) : isUserReport && reportedMember ? (
          <ReportedMember member={reportedMember} canManageUsers={canManageUsers} />
        ) : report.original ? null : (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <UserRound aria-hidden className="mt-0.5 size-4 shrink-0" />
            {isUserReport
              ? "This member's account no longer exists."
              : `This ${humanizeType(report.targetType)} was deleted or taken back, so there is nothing to read here anymore.`}
          </p>
        )}
      </div>

      {report.status === "open" && report.openReportsForItem > 1 && (
        <p className="mt-3 text-sm text-foreground">
          <strong className="font-semibold">{plural(report.openReportsForItem, "open report")}</strong> about this{" "}
          {isUserReport ? "member" : "item"}.{canHide && " Hiding it closes all of them."}
        </p>
      )}

      {report.status === "open" ? (
        <div className="mt-4 border-t border-border/70 pt-4">
          <ReportActions reportId={report.id} canHide={canHide} isUserReport={isUserReport} />
        </div>
      ) : (
        <div className="mt-4 border-t border-border/70 pt-3 text-sm text-muted-foreground">
          <p>
            {status.label}
            {report.resolvedBy ? ` by ${report.resolvedBy.displayName}` : ""}
            {report.resolvedAt ? ` on ${formatClub(report.resolvedAt, "MMM d, yyyy")}` : ""}
          </p>
          {report.resolution && <p className="mt-1 break-words text-foreground/85">“{report.resolution}”</p>}
        </div>
      )}
    </article>
  );
}
