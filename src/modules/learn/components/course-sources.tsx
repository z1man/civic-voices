import { ExternalLink } from "lucide-react";
import { urlHost } from "@/lib/text";
import type { CourseSource } from "../types";

function SourceLinks({ sources }: { sources: CourseSource[] }) {
  return sources.map((source, index) => (
    <li key={`${source.url}-${index}`} className="flex items-start gap-2 text-sm">
      <ExternalLink aria-hidden className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0">
        <a href={source.url} target="_blank" rel="noopener noreferrer nofollow"
          className="wrap-anywhere text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-ring">
          {source.title}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        <span className="text-xs text-muted-foreground">{urlHost(source.url)}</span>
      </span>
    </li>
  ));
}

const SUMMARY = "cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

/** The members' side panel: every source, folded away. */
export function CourseSources({ sources }: { sources: CourseSource[] }) {
  if (!sources.length) return null;
  return (
    <details className="mt-6 rounded-xl border border-border bg-card p-4">
      <summary className={SUMMARY}>
        Sources &amp; further reading <span className="text-sm font-normal text-muted-foreground">({sources.length})</span>
      </summary>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Official references and further reading selected for this course. Links open in a new tab.</p>
      <ul className="mt-4 space-y-3"><SourceLinks sources={sources} /></ul>
    </details>
  );
}

const SHOWN = 6;

/** The public course page: the first few sources in the open, the rest one click away. */
export function SourceList({ sources }: { sources: CourseSource[] }) {
  const more = sources.slice(SHOWN);
  return (
    <div className="space-y-4">
      <ul className="space-y-3"><SourceLinks sources={sources.slice(0, SHOWN)} /></ul>
      {more.length > 0 && (
        <details>
          <summary className={`${SUMMARY} w-fit text-sm text-primary`}>Show {more.length} more</summary>
          <ul className="mt-4 space-y-3"><SourceLinks sources={more} /></ul>
        </details>
      )}
    </div>
  );
}
