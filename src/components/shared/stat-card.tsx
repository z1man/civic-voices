import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type StatCardProps = {
  /** Short label, e.g. "Lessons done". */
  label: React.ReactNode;
  /** The number or short value. */
  value: React.ReactNode;
  emoji?: EmojiName | (string & {});
  icon?: LucideIcon;
  tone?: Tone;
  /** Supporting line under the value, e.g. "3 this week". */
  hint?: React.ReactNode;
  /** Makes the whole card a link. */
  href?: string;
  className?: string;
  /** Extra content at the bottom (e.g. a <ProgressRing> or <XpBar>). */
  children?: React.ReactNode;
};

/**
 * A single metric on a card — for hubs and dashboards. Keep personal stats private (only the member
 * and the admins who need them should see them).
 *
 *   <StatCard label="Service hours" value={12.5} emoji="handshake" tone="leaf" hint="Approved this term" />
 */
export function StatCard({ label, value, emoji, icon: Icon, tone = "teal", hint, href, className, children }: StatCardProps) {
  const t = toneClasses(tone);
  const body = (
    <>
      <span aria-hidden className={cn("pointer-events-none absolute -top-10 -right-10 size-28 rounded-full opacity-70", t.softBg)} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{label}</p>
          <p className="font-display text-3xl leading-tight font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        </div>
        {(emoji || Icon) && (
          <span aria-hidden className={cn("relative grid size-11 shrink-0 place-items-center rounded-xl", t.softBg)}>
            {emoji ? <Emoji name={emoji} size={28} decorative /> : Icon ? <Icon className={cn("size-5", t.text)} /> : null}
          </span>
        )}
      </div>
      {hint && <p className="relative mt-1.5 text-sm text-muted-foreground">{hint}</p>}
      {children && <div className="relative mt-4">{children}</div>}
    </>
  );

  const classes = cn(
    "relative block overflow-hidden rounded-xl bg-card p-4 text-card-foreground min-[22.5rem]:p-5 shadow-xs ring-1 ring-foreground/8",
    href && "transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
    className,
  );

  return href ? (
    <Link href={href} data-slot="stat-card" className={classes}>
      {body}
    </Link>
  ) : (
    <div data-slot="stat-card" className={classes}>
      {body}
    </div>
  );
}
