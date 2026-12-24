import { isValidElement } from "react";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import { headingId } from "@/lib/text";
import { cn } from "@/lib/utils";
import { markdownOptions } from "./markdown-options";

export type MarkdownProps = {
  /** Markdown text (GitHub-flavored). Raw HTML is dropped; output is sanitized. */
  source: string | null | undefined;
  /** Type scale: `sm` for comments/replies, `base` (default) for posts, `lg` for long reads. */
  size?: "sm" | "base" | "lg";
  /**
   * Demote headings by one level (# → h2) so user content never adds a second <h1> to the page.
   * Default true.
   */
  shiftHeadings?: boolean;
  /** Give headings anchor ids that match `extractHeadings(source)` from `@/lib/text` (tables of contents). */
  headingIds?: boolean;
  className?: string;
};

const HERE = "https://here.invalid";

/** Leaves the site, in any notation browsers accept: "https://example.org", "//example.org", "http:example.org", "mailto:". */
function isExternal(href: string): boolean {
  return URL.canParse(href) || !URL.canParse(href, HERE) || new URL(href, HERE).origin !== HERE;
}

/** The text a heading renders, without its inline formatting. */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

const heading = (Tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6", withId: boolean) =>
  function Heading({ node, ...props }: React.ComponentProps<"h2"> & { node?: unknown }) {
    void node;
    return <Tag {...props} id={withId ? headingId(textOf(props.children)) : props.id} />;
  };

const baseComponents: Components = {
  a({ node, href, children, ...props }) {
    void node;
    if (href && isExternal(href)) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow" {...props}>
          {children}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      );
    }
    if (href?.startsWith("/")) {
      return (
        <Link href={href} {...props}>
          {children}
        </Link>
      );
    }
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  },
  img({ node, src, alt }) {
    void node;
    // Only same-origin images (e.g. /emoji/...). Remote images could track readers, so show alt text.
    if (typeof src === "string" && src.startsWith("/") && !src.startsWith("//")) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" />;
    }
    return <span className="text-muted-foreground italic">[image{alt ? `: ${alt}` : ""}]</span>;
  },
  // Wide tables scroll sideways inside a focusable box, so keyboard users can reach every column.
  table({ node, ...props }) {
    void node;
    return (
      <div role="group" aria-label="Table" tabIndex={0} className="md-table">
        <table {...props} />
      </div>
    );
  },
  // Task-list boxes are read-only; say what they show.
  input({ node, ...props }) {
    void node;
    return <input {...props} aria-label={props.checked ? "Done" : "To do"} />;
  },
};

const headings = (shifted: boolean, withId: boolean): Components =>
  shifted
    ? { h1: heading("h2", withId), h2: heading("h3", withId), h3: heading("h4", withId), h4: heading("h5", withId), h5: heading("h6", withId), h6: heading("h6", withId) }
    : { h1: heading("h1", withId), h2: heading("h2", withId), h3: heading("h3", withId), h4: heading("h4", withId), h5: heading("h5", withId), h6: heading("h6", withId) };

// Built once: new component identities on every render would remount the whole document.
const COMPONENTS = {
  plain: { ...baseComponents, ...headings(false, false) },
  shifted: { ...baseComponents, ...headings(true, false) },
  plainWithIds: { ...baseComponents, ...headings(false, true) },
  shiftedWithIds: { ...baseComponents, ...headings(true, true) },
} satisfies Record<string, Components>;

/**
 * Safe Markdown renderer for all user and staff content (GFM: lists, tables, task lists, strikethrough,
 * autolinks). No raw HTML, sanitized output, external links open in a new tab with
 * `rel="noopener noreferrer nofollow"`, remote images are not loaded. Works in Server and Client Components.
 *
 *   <Markdown source={post.body} />
 *   <Markdown source={reply.body} size="sm" />
 */
export function Markdown({ source, size = "base", shiftHeadings = true, headingIds = false, className }: MarkdownProps) {
  if (!source?.trim()) return null;
  return (
    <div
      data-slot="markdown"
      className={cn("prose-civic", size === "sm" && "prose-sm", size === "lg" && "prose-lg", className)}
    >
      <ReactMarkdown
        {...markdownOptions(source)}
        components={COMPONENTS[shiftHeadings ? (headingIds ? "shiftedWithIds" : "shifted") : headingIds ? "plainWithIds" : "plain"]}
      />
    </div>
  );
}
