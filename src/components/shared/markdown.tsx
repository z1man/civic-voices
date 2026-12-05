import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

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
  className?: string;
};

const EXTERNAL = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;

function isExternal(href: string | undefined): boolean {
  if (!href) return false;
  return EXTERNAL.test(href) || /^mailto:/i.test(href);
}

const shift = (Tag: "h2" | "h3" | "h4" | "h5" | "h6") =>
  function ShiftedHeading({ node, ...props }: React.ComponentProps<"h2"> & { node?: unknown }) {
    void node;
    return <Tag {...props} />;
  };

const baseComponents: Components = {
  a({ node, href, children, ...props }) {
    void node;
    if (href && href.startsWith("/") && !href.startsWith("//")) {
      return (
        <Link href={href} {...props}>
          {children}
        </Link>
      );
    }
    if (isExternal(href)) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow" {...props}>
          {children}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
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
  table({ node, ...props }) {
    void node;
    return <table {...props} />;
  },
};

const shiftedComponents: Components = {
  ...baseComponents,
  h1: shift("h2"),
  h2: shift("h3"),
  h3: shift("h4"),
  h4: shift("h5"),
  h5: shift("h6"),
  h6: shift("h6"),
};

/**
 * Safe Markdown renderer for all user and staff content (GFM: lists, tables, task lists, strikethrough,
 * autolinks). No raw HTML, sanitized output, external links open in a new tab with
 * `rel="noopener noreferrer nofollow"`, remote images are not loaded. Works in Server and Client Components.
 *
 *   <Markdown source={post.body} />
 *   <Markdown source={reply.body} size="sm" />
 */
export function Markdown({ source, size = "base", shiftHeadings = true, className }: MarkdownProps) {
  if (!source?.trim()) return null;
  return (
    <div
      data-slot="markdown"
      className={cn("prose-civic", size === "sm" && "prose-sm", size === "lg" && "prose-lg", className)}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        skipHtml
        components={shiftHeadings ? shiftedComponents : baseComponents}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
