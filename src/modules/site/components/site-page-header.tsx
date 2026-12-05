import { Container } from "@/components/shared/container";
import { PageHeader } from "@/components/shared/page-header";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type SitePageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  emoji?: EmojiName | (string & {});
  tone?: Tone;
  actions?: React.ReactNode;
  children?: React.ReactNode;
};

/** Page header band for public pages: the shared `PageHeader` (hero size) on a dotted, tinted band. */
export function SitePageHeader({ title, description, eyebrow, emoji, tone = "teal", actions, children }: SitePageHeaderProps) {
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
      <Container className="pt-12 pb-12 sm:pt-16 sm:pb-14">
        <PageHeader
          size="hero"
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
