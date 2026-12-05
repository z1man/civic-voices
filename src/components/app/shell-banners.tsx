import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import type { Announcement } from "@/lib/settings";
import { cn } from "@/lib/utils";

const ANNOUNCEMENT_STYLES: Record<Announcement["tone"], { className: string; emoji: string; label: string }> = {
  info: { className: "bg-sky-soft text-sky-ink", emoji: "megaphone", label: "Announcement" },
  celebrate: { className: "bg-sun-soft text-sun-ink", emoji: "party-popper", label: "Celebration" },
  warning: { className: "bg-coral-soft text-coral-ink", emoji: "warning", label: "Important" },
};

function BannerRow({ className, children, label }: { className: string; children: React.ReactNode; label: string }) {
  return (
    <div role="region" aria-label={label} className={cn("border-b border-foreground/5 px-4 py-2.5 text-sm sm:px-6 lg:px-10", className)}>
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3">{children}</div>
    </div>
  );
}

/** Club-wide announcement set by an admin in Settings (shown under the members topbar). */
export function AnnouncementBanner({ announcement }: { announcement: Announcement }) {
  const s = ANNOUNCEMENT_STYLES[announcement.tone] ?? ANNOUNCEMENT_STYLES.info;
  return (
    <BannerRow className={s.className} label={s.label}>
      <Emoji name={s.emoji} size={22} decorative />
      <p className="min-w-0 flex-1 font-medium text-foreground">{announcement.text}</p>
      {announcement.href && (
        <Link
          href={announcement.href}
          className="inline-flex shrink-0 items-center gap-1 font-semibold underline-offset-4 hover:underline"
        >
          Details
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      )}
    </BannerRow>
  );
}

/** Gentle notice for under-13 members until the advisor confirms parent/guardian permission. */
export function ConsentPendingBanner() {
  return (
    <BannerRow className="bg-teal-soft text-teal-ink" label="Account status">
      <Emoji name="hourglass" size={22} decorative />
      <p className="min-w-0 flex-1 text-foreground">
        <span className="font-semibold">Posting unlocks after your advisor confirms parent permission.</span>{" "}
        <span className="text-muted-foreground">You can still read, learn, and play in the meantime.</span>
      </p>
    </BannerRow>
  );
}
