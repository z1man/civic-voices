import { Container } from "@/components/shared/container";
import { PageHeader, type Crumb } from "@/components/shared/page-header";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type SitePageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  emoji?: EmojiName | (string & {});
  tone?: Tone;
  breadcrumb?: Crumb[];
  /** `default` for pages below a landing page. */
  size?: "hero" | "default";
  actions?: React.ReactNode;
  children?: React.ReactNode;
};

/** Page header band for public pages: the shared `PageHeader` (hero size) on a dotted, tinted band. */
export function SitePageHeader({ title, description, eyebrow, emoji, tone = "teal", breadcrumb, size = "hero", actions, children }: SitePageHeaderProps) {
  return (
    <div className="relative isolate overflow-hidden border-b border-border/70">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-70" />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -top-48 -right-40 -z-10 size-[34rem] rounded-full opacity-80 blur-3xl dark:opacity-45",
          toneClasses(tone).softBg,
        )}
      />
      <Container className={size === "hero" ? "pt-12 pb-12 sm:pt-16 sm:pb-14" : "pt-6 pb-8 sm:pt-8 sm:pb-10"}>
        <PageHeader
          size={size}
          breadcrumb={breadcrumb}
          rule={false}
          className="mb-0"
          title={title}
          description={description}
          eyebrow={eyebrow}
          emoji={emoji}
          tone={tone}
          actions={actions}
        >
          {children}
        </PageHeader>
      </Container>
    </div>
  );
}
