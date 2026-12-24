import "server-only";
import Link from "next/link";
import { Star } from "lucide-react";
import { can } from "@/lib/auth/permissions";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { KIND_META } from "../constants";
import { listFreshResources } from "../queries";
import { sourceLabel } from "../service";
import { KindTile } from "./kind-icon";

/** Hub rail: the three newest or most recently featured resources. Nothing while the library is empty. */
export async function ResourcesHubWidget({ user }: HubWidgetProps) {
  const items = can(user, "learn.use") ? await listFreshResources(3) : [];
  if (items.length === 0) return null;
  return (
    <HubSection id="fresh-resources" title="Fresh in the library" href="/resources" linkLabel="Library">
      <HubCard className="p-2">
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/resources/${item.id}`} className="flex items-start gap-3 rounded-lg p-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                <KindTile kind={item.kind} topic={item.topic} />
                <span className="min-w-0">
                  <span className="block text-sm leading-snug font-semibold">{item.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span className="[overflow-wrap:anywhere]">{KIND_META[item.kind].label} · {sourceLabel(item)}</span>
                    {item.featured && (
                      <span className="inline-flex items-center gap-1 font-semibold text-sun-ink">
                        <Star aria-hidden className="size-3 fill-current" />
                        Staff pick
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </HubCard>
    </HubSection>
  );
}
