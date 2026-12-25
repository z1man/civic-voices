import { Fragment } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChapterLabel } from "@/components/shared/chapter-label";
import { Emoji } from "@/components/shared/emoji";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

export type PageHeaderProps = {
  /** Page title — rendered as the page's single <h1> in the display face. */
  title: React.ReactNode;
  /** One or two sentences under the title. */
  description?: React.ReactNode;
  /** Small uppercase label above the title (e.g. the section name). */
  eyebrow?: React.ReactNode;
  /** Numbered chapter label above the title ("01 — Write"). Replaces `eyebrow`. */
  chapter?: { number: number | string; label: React.ReactNode };
  /** Fluent emoji key shown in a toned tile (preferred for module pages — use the registry emoji). */
  emoji?: EmojiName | (string & {});
  /** Lucide icon shown in the tile when no emoji is given. */
  icon?: LucideIcon;
  /** Accent for the tile, chapter number and header rule. Use the module's registry tone. */
  tone?: Tone;
  /** Right-aligned actions (primary button, menus…). They move below the title when there isn't enough room next to it. */
  actions?: React.ReactNode;
  /** Optional breadcrumb trail; the last crumb is the current page. */
  breadcrumb?: Crumb[];
  /** `compact` for detail pages, `hero` for hubs/landing pages. */
  size?: "default" | "compact" | "hero";
  /** Draw the bottom rule with a tone accent. Default true. */
  rule?: boolean;
  className?: string;
  /** Extra content under the header text (filters, tabs, meta row). */
  children?: React.ReactNode;
};

const TITLE_SIZES = {
  compact: "text-2xl sm:text-[1.75rem]",
  default: "text-[1.625rem] min-[22.5rem]:text-3xl sm:text-4xl",
  hero: "text-4xl sm:text-5xl lg:text-[3.5rem]",
} as const;

/**
 * The header every page starts with: emoji tile, chapter/eyebrow, display title, description, actions.
 *
 *   const nav = APP_NAV.find((i) => i.href === "/forum")!;
 *   <PageHeader title={nav.label} description={nav.description} emoji={nav.emoji} tone={nav.tone}
 *     actions={<Button asChild><Link href="/forum/new">New thread</Link></Button>} />
 */
export function PageHeader({
  title,
  description,
  eyebrow,
  chapter,
  emoji,
  icon: Icon,
  tone = "teal",
  actions,
  breadcrumb,
  size = "default",
  rule = true,
  className,
  children,
}: PageHeaderProps) {
  const t = toneClasses(tone);
  const hasTile = Boolean(emoji || Icon);
  const tileSize = size === "hero" ? "size-16 sm:size-20" : size === "compact" ? "size-12" : "size-14 sm:size-16";
  const emojiSize = size === "hero" ? 56 : size === "compact" ? 32 : 42;

  return (
    <header
      data-slot="page-header"
      className={cn("relative mb-8 sm:mb-10", rule && "border-b border-border/80 pb-6 sm:pb-8", className)}
    >
      {breadcrumb && breadcrumb.length > 0 && (
        <Breadcrumb className="mb-4">
          <BreadcrumbList>
            {breadcrumb.map((crumb, i) => {
              const last = i === breadcrumb.length - 1;
              return (
                <Fragment key={`${crumb.label}-${i}`}>
                  <BreadcrumbItem>
                    {last || !crumb.href ? (
                      <BreadcrumbPage className="max-w-[14rem] truncate">{crumb.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link href={crumb.href}>{crumb.label}</Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {!last && <BreadcrumbSeparator />}
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      )}

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className={cn("flex min-w-0 grow items-start gap-4 sm:items-center sm:gap-5", size === "hero" ? "basis-lg" : "basis-sm")}>
          {hasTile && (
            <div
              aria-hidden
              className={cn(
                "group/tile relative grid shrink-0 place-items-center rounded-2xl",
                "shadow-[inset_0_1px_0_rgb(255_255_255/0.55),0_1px_2px_rgb(16_40_63/0.06)] ring-1 ring-foreground/5 ring-inset",
                "dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
                t.softBg,
                tileSize,
              )}
            >
              {emoji ? (
                <Emoji
                  name={emoji}
                  size={emojiSize}
                  decorative
                  priority
                  className="-rotate-6 transition-transform duration-300 ease-out group-hover/tile:rotate-0"
                />
              ) : Icon ? (
                <Icon className={cn("size-7", t.text)} strokeWidth={1.75} />
              ) : null}
            </div>
          )}
          <div className="min-w-0 space-y-2">
            {chapter ? (
              <ChapterLabel number={chapter.number} label={chapter.label} tone={tone === "ink" ? "coral" : tone} />
            ) : eyebrow ? (
              <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">{eyebrow}</p>
            ) : null}
            <h1 className={cn("font-display font-semibold tracking-tight text-foreground", TITLE_SIZES[size])}>{title}</h1>
            {description && (
              <p
                className={cn(
                  "max-w-2xl text-muted-foreground",
                  size === "hero" ? "text-base sm:text-lg" : "text-[0.9375rem] sm:text-base",
                )}
              >
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {children && <div className="mt-6">{children}</div>}

      {rule && <span aria-hidden className={cn("absolute -bottom-px left-0 h-[3px] w-14 rounded-full", t.fill)} />}
    </header>
  );
}
