import Link from "next/link";
import { Pin } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserChip } from "@/components/shared/user-chip";
import type { ClassUpdate } from "../queries";
import { PANEL } from "./bits";
import { Pill } from "./pills";

/** Posts from the teachers, pinned ones first. */
export function ClassUpdates({ updates, total, allHref }: { updates: ClassUpdate[]; total: number; allHref: string }) {
  return (
    <div className="grid grid-cols-1 gap-4">
      <ul className="grid grid-cols-1 gap-4">
        {updates.map((update) => (
          <li key={update.id} className={PANEL}>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
              {update.author ? (
                <UserChip user={update.author} showUsername={false}>
                  <RelativeTime date={update.createdAt} />
                </UserChip>
              ) : (
                <span>
                  Class teacher · <RelativeTime date={update.createdAt} />
                </span>
              )}
              {update.editedAt && <span className="text-xs">Edited</span>}
              {update.pinned && (
                <Pill tone="sun" icon={Pin} className="ml-auto">
                  Pinned
                </Pill>
              )}
            </div>
            <Markdown source={update.body} size="sm" />
          </li>
        ))}
      </ul>
      {total > updates.length && (
        <Link
          href={allHref}
          scroll={false}
          className="w-fit rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Show all {total} updates
        </Link>
      )}
    </div>
  );
}
