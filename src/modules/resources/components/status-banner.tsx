import { CircleX, Clock3, EyeOff } from "lucide-react";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "../constants";
import type { ResourceDetail } from "../queries";
import { statusNote } from "../service";
import { ReviewButtons } from "./staff-buttons";

const ICONS = { pending: Clock3, hidden: EyeOff, rejected: CircleX } as const;

export type StatusBannerProps = {
  item: Pick<ResourceDetail, "id" | "title" | "url" | "status" | "flags" | "staff">;
};

/** Why members can't see this yet, with the decision buttons for the people who can make it. */
export function StatusBanner({ item }: StatusBannerProps) {
  if (item.status === "published") return null;
  const Icon = ICONS[item.status];
  // Members only get here for something of their own, and leaders can decide about everything except that.
  const canDecide = item.staff?.canDecide ?? false;
  return (
    <section
      aria-labelledby="resource-status"
      className={cn(
        "mb-6 flex items-start gap-3.5 rounded-xl p-4 ring-1 sm:p-5 print:hidden",
        item.status === "pending" ? "bg-sun-soft ring-sun/50" : "bg-muted ring-foreground/10",
      )}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", item.status === "pending" ? "text-sun-ink" : "text-muted-foreground")} />
      <div className="min-w-0 flex-1">
        <h2 id="resource-status" className={cn("font-sans text-base font-semibold", item.status === "pending" && "text-sun-ink")}>
          {STATUS_LABELS[item.status]}
        </h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed">{statusNote(item.status, !canDecide)}</p>

        {item.flags.length > 0 && (
          <p className="mt-2 text-sm">
            <span className="font-semibold">The filter noticed:</span>{" "}
            {item.flags.map((flag) => (flag in TEXT_FLAG_LABELS ? TEXT_FLAG_LABELS[flag as TextFlag] : flag)).join(", ")}
          </p>
        )}
        {canDecide && item.staff && (
          <div className="mt-4">
            {item.status === "pending" && (
              <p className="mb-3 max-w-prose text-sm">
                {item.url
                  ? "Open the link first. Is it free, safe for ages 11 to 17, and what the description says?"
                  : "Read all of it first. Is it correct, original, and useful to other members?"}
              </p>
            )}
            <ReviewButtons id={item.id} title={item.title} status={item.status} version={item.staff.version} />
          </div>
        )}
      </div>
    </section>
  );
}
