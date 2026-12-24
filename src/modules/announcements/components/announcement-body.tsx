import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { Button } from "@/components/ui/button";
import { urlHost } from "@/lib/text";
import { membersOnlyPaths } from "@/modules/site/seo";
import { linkText } from "../service";

/** A page visitors have to sign in for (a public post may still link to one). */
export function isMembersOnlyPath(path: string): boolean {
  const pathname = path.split(/[?#]/)[0];
  return path.startsWith("/") && membersOnlyPaths().some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
}

/** The post's link button: an app page, or another website in a new tab with its host spelled out. */
export function AnnouncementLink({ url, label, forVisitors = false }: { url: string; label: string | null; forVisitors?: boolean }) {
  const text = linkText(url, label);
  if (url.startsWith("/")) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button asChild size="lg" className="h-11 px-5">
          <Link href={url}>
            {text}
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
        </Button>
        {forVisitors && isMembersOnlyPath(url) && <p className="text-sm text-muted-foreground">For members. You&apos;ll be asked to sign in.</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button asChild size="lg" className="h-11 px-5">
        <a href={url} target="_blank" rel="noopener noreferrer">
          {text}
          <ArrowUpRight aria-hidden data-icon="inline-end" />
        </a>
      </Button>
      <p className="text-sm break-all text-muted-foreground">Opens {urlHost(url)} in a new tab.</p>
    </div>
  );
}

/** The text of an announcement and its link button, as every reader sees it. */
export function AnnouncementBody({
  body,
  linkUrl,
  linkLabel,
  size = "base",
  forVisitors = false,
}: {
  body: string;
  linkUrl: string | null;
  linkLabel: string | null;
  size?: "sm" | "base" | "lg";
  forVisitors?: boolean;
}) {
  // The text sits right under the page's title, so "##" becomes an <h2> unless the author also used "#".
  return (
    <>
      <Markdown source={body} size={size} shiftHeadings={/^#\s/m.test(body)} />
      {linkUrl && (
        <div className={body.trim() ? "mt-8" : undefined}>
          <AnnouncementLink url={linkUrl} label={linkLabel} forVisitors={forVisitors} />
        </div>
      )}
    </>
  );
}
