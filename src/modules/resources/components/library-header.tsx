import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TabNav } from "@/components/shared/tab-nav";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { APP_NAV } from "@/modules/registry";
import { countMine } from "../queries";

const nav = APP_NAV.find((item) => item.href === "/resources")!;

export function ShareButton({ size = "lg" }: { size?: "lg" | "default" }) {
  return (
    <Button asChild size={size}>
      <Link href="/resources/new">
        <Plus aria-hidden data-icon="inline-start" />
        Share a resource
      </Link>
    </Button>
  );
}

/** Title and tabs shared by the library, the saved list and "Shared by you". */
export async function LibraryHeader({ user, title, description }: { user: SessionUser; title: string; description: string }) {
  const counts = await countMine(user);
  const canShare = can(user, "content.post");
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        emoji={nav.emoji}
        tone={nav.tone}
        actions={canShare && <ShareButton />}
        rule={false}
        className="mb-4 sm:mb-5"
      />
      <TabNav
        label="Resources"
        className="mb-6 sm:mb-8"
        items={[
          { label: "Library", href: "/resources" },
          { label: "Saved", href: "/resources/saved", count: counts.saved },
          ...(canShare || counts.shared > 0 ? [{ label: "Shared by you", href: "/resources/shared", count: counts.shared }] : []),
        ]}
      />
    </>
  );
}
