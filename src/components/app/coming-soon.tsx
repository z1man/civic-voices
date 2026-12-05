import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ADMIN_NAV, APP_NAV, NAV_GROUPS } from "@/modules/registry";

export type ComingSoonPageProps = {
  /** Registry href to describe (e.g. "/forum"). Falls back to the explicit props. */
  href?: string;
  title?: string;
  description?: string;
  emoji?: string;
  /** Where the "back" button goes. Default /hub (or /admin for admin routes). */
  backHref?: string;
};

/**
 * Placeholder used by routes whose module hasn't been built yet. Module agents replace the page that
 * renders it — keep it out of finished pages.
 */
export function ComingSoonPage({ href, title, description, emoji, backHref }: ComingSoonPageProps) {
  const isAdmin = href?.startsWith("/admin") ?? false;
  const item = href ? (isAdmin ? ADMIN_NAV : APP_NAV).find((i) => i.href === href) : undefined;
  const group = item ? NAV_GROUPS.find((g) => g.id === item.group)?.label : undefined;
  const back = backHref ?? (isAdmin ? "/admin" : "/hub");
  const showBack = back !== href;

  return (
    <>
      <PageHeader
        title={title ?? item?.label ?? "Coming soon"}
        description={description ?? item?.description}
        eyebrow={isAdmin ? `Admin · ${group ?? "Console"}` : group}
        emoji={emoji ?? item?.emoji ?? "sparkles"}
        tone={item?.tone ?? "teal"}
      />
      <EmptyState
        size="lg"
        emoji="seedling"
        tone="leaf"
        title="This space is still growing"
        description="Club members are building this part of Civic Voices right now. Check back soon — it will be worth the wait."
        action={
          showBack ? (
            <Button asChild variant="outline">
              <Link href={back}>
                <ArrowLeft aria-hidden data-icon="inline-start" />
                {isAdmin ? "Back to the console" : "Back to My Hub"}
              </Link>
            </Button>
          ) : undefined
        }
      />
    </>
  );
}
