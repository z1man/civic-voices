import { ExternalLink } from "lucide-react";
import type { CourseSource } from "../types";

export function CourseSources({ sources }: { sources: CourseSource[] }) {
  if (!sources.length) return null;
  return (
    <details className="mt-6 rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
        Sources &amp; further reading <span className="text-sm font-normal text-muted-foreground">({sources.length})</span>
      </summary>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Official references and further reading selected for this course. Links open in a new tab.</p>
      <ul className="mt-4 space-y-3">
        {sources.map((source, index) => (
          <li key={`${source.url}-${index}`} className="flex items-start gap-2 text-sm">
            <ExternalLink aria-hidden className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
            <a href={source.url} target="_blank" rel="noopener noreferrer nofollow"
              className="wrap-anywhere text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-ring">
              {source.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
