"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText } from "lucide-react";
import type { Role } from "@/lib/auth/types";
import { topicFor } from "../paths";

/** Ends every page of the members' area: the part of the user guide that explains it. */
export function PageGuideLink({ role }: { role: Role }) {
  const topic = topicFor(usePathname(), role);
  if (!topic) return null;
  return (
    <p className="mt-16 border-t border-border/70 pt-4 text-sm print:hidden">
      <Link href={`/guide/${topic}`} className="inline-flex items-center gap-2 font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        <BookOpenText aria-hidden className="size-4" />
        How to use this page
      </Link>
    </p>
  );
}
