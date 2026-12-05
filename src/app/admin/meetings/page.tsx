import type { Metadata } from "next";
import { ComingSoonPage } from "@/components/app/coming-soon";

// Placeholder from the design-system foundation — the owning module agent replaces this page.
export const metadata: Metadata = { title: "Meetings" };

export default function Page() {
  return <ComingSoonPage href="/admin/meetings" />;
}
