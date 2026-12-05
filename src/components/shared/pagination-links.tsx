import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PaginationLinksProps = {
  /** Current page, 1-based. */
  page: number;
  totalPages: number;
  /** Build the href for a page. Alternatively pass `basePath` (+ `query`). */
  href?: (page: number) => string;
  /** Path to paginate, e.g. "/forum". Page 1 omits the param. */
  basePath?: string;
  /** Other search params to keep (e.g. { tab: "open" }). */
  query?: Record<string, string | undefined>;
  /** Search param name. Default "page". */
  param?: string;
  /** Accessible name. Default "Pagination". */
  label?: string;
  className?: string;
};

function pageWindow(page: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

/**
 * Server-friendly pagination with real links (works without JS, crawlable). Renders nothing for one page.
 *
 *   <PaginationLinks page={page} totalPages={pages} basePath="/forum" query={{ tag }} />
 */
export function PaginationLinks({
  page,
  totalPages,
  href,
  basePath = "",
  query,
  param = "page",
  label = "Pagination",
  className,
}: PaginationLinksProps) {
  if (totalPages <= 1) return null;
  const current = Math.min(Math.max(1, page), totalPages);

  const build =
    href ??
    ((p: number) => {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(query ?? {})) if (v) sp.set(k, v);
      if (p > 1) sp.set(param, String(p));
      const qs = sp.toString();
      return qs ? `${basePath}?${qs}` : basePath || "?";
    });

  const prev = current > 1 ? build(current - 1) : null;
  const next = current < totalPages ? build(current + 1) : null;

  return (
    <nav aria-label={label} data-slot="pagination-links" className={cn("flex items-center justify-between gap-2", className)}>
      {prev ? (
        <Link href={prev} rel="prev" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ChevronLeft aria-hidden />
          <span>Previous</span>
        </Link>
      ) : (
        <span aria-hidden className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-40")}>
          <ChevronLeft />
          <span>Previous</span>
        </span>
      )}

      <ul className="hidden items-center gap-1 sm:flex">
        {pageWindow(current, totalPages).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} aria-hidden className="px-1.5 text-muted-foreground">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={build(p)}
                aria-current={p === current ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={cn(
                  buttonVariants({ variant: p === current ? "secondary" : "ghost", size: "icon-sm" }),
                  "tabular-nums",
                  p === current && "font-semibold ring-1 ring-primary/25",
                )}
              >
                {p}
              </Link>
            </li>
          ),
        )}
      </ul>
      <p className="text-sm text-muted-foreground tabular-nums sm:hidden">
        Page {current} of {totalPages}
      </p>

      {next ? (
        <Link href={next} rel="next" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <span>Next</span>
          <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span aria-hidden className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-40")}>
          <span>Next</span>
          <ChevronRight />
        </span>
      )}
    </nav>
  );
}
