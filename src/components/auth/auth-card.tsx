import { Emoji } from "@/components/shared/emoji";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type AuthCardProps = {
  /** Fluent emoji key shown in the header tile. */
  emoji: string;
  eyebrow: string;
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
};

/** The card used by /login, /signup and /change-password (inside the (auth) layout). */
export function AuthCard({ emoji, eyebrow, title, description, children, footer, className }: AuthCardProps) {
  return (
    <Card className={cn("gap-0 py-0 shadow-sm", className)}>
      <CardHeader className="gap-3 border-b px-6 py-6 sm:px-8 sm:py-7">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/8 ring-1 ring-primary/10">
            <Emoji name={emoji} size={36} decorative priority />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">{eyebrow}</p>
            <h1 className="font-display text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
          </div>
        </div>
        <CardDescription className="text-[0.95rem] leading-relaxed">{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-6 py-6 sm:px-8 sm:py-7">{children}</CardContent>
      {footer ? (
        <CardFooter className="flex-col items-start gap-1 border-t bg-muted/40 px-6 py-4 text-sm text-muted-foreground sm:px-8">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  );
}

/** Numbered section heading inside the sign-up form ("01 — Your invite"). */
export function FormSection({ number, title, children }: { number: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`section-${number}`} className="flex flex-col gap-5">
      <h2 id={`section-${number}`} className="flex items-baseline gap-2 text-sm font-semibold">
        <span className="font-display text-primary tabular-nums">{number}</span>
        <span aria-hidden className="text-muted-foreground">
          —
        </span>
        <span>{title}</span>
      </h2>
      {children}
    </section>
  );
}
