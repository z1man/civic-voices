import { Emoji } from "@/components/shared/emoji";
import { cn } from "@/lib/utils";

/** The safety reminder shown with every list of outside opportunities. */
export function GuardianNotice({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <aside
      aria-label="Before you sign up"
      className={cn("flex items-start gap-3.5 rounded-xl bg-sun-soft text-foreground ring-1 ring-sun/60", compact ? "p-4" : "p-4 sm:p-5", className)}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-card/80 shadow-xs">
        <Emoji name="people-hugging" size={28} decorative />
      </span>
      <div className="min-w-0 text-sm leading-relaxed">
        <p className="font-display text-base font-semibold text-foreground">Check with a parent or guardian before you sign up.</p>
        <p className="mt-1 text-muted-foreground">
          These programs are run by other organizations, outside Civic Voices. Many need a signed permission form, and some need an
          adult to come with you.{compact ? "" : " Plan your ride together, and never share your address or phone number with people you meet online."}
        </p>
      </div>
    </aside>
  );
}
