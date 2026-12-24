import { Fragment } from "react";
import { highlightSegments } from "@/lib/text";

/** Marks every case-insensitive match of a phrase (or of several search words) in `text`. */
export function HighlightText({ text, query }: { text: string; query: string | readonly string[] }) {
  return (
    <>
      {highlightSegments(text, query).map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rounded-[3px] bg-sun/45 text-foreground [box-decoration-break:clone] dark:bg-sun/30">
            {segment.text}
          </mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}
