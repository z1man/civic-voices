import { LogoMark } from "@/components/site/logo";
import { SpeechBracket } from "@/components/shared/speech-bracket";
import { WebAddress } from "@/components/shared/web-address";
import { CLUB } from "@/config/club";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { certificateLabel } from "../certificate-code";
import { CertificateSeal } from "./certificate-seal";

/** The certificate is paper: it keeps the light theme's colors in dark mode. Printed, the sheet itself is the paper. */
const PAPER_TOKENS = {
  "--foreground": "#10283f",
  "--primary": "#146a6d",
  "--primary-foreground": "#ffffff",
  "--sun": "#ffc759",
  "--coral": "#e86c55",
  "--hl-strength": "52%",
} as React.CSSProperties;

const LABEL = "text-[max(0.625rem,1.05*var(--u))] font-semibold tracking-[0.18em] text-midnight/65 uppercase";
const SMALL = "text-[max(0.75rem,1.3*var(--u))] leading-snug";

const nameSize = (name: string) =>
  name.length <= 16 ? "text-[max(2.25rem,7*var(--u))]" : name.length <= 26 ? "text-[max(1.875rem,5.4*var(--u))]" : "text-[max(1.375rem,3.5*var(--u))]";

const titleSize = (title: string) =>
  title.length <= 34 ? "text-[max(1.5rem,3.9*var(--u))]" : title.length <= 70 ? "text-[max(1.3125rem,2.9*var(--u))]" : "text-[max(1.125rem,2.1*var(--u))]";

export type CertificateSheetProps = {
  /** Display name only: never a username or a full legal name. */
  name: string;
  courseTitle: string;
  lessonCount: number;
  completedAt: Date;
  /** The stored eight characters. */
  code: string;
  /** Where anyone can enter the code, without the protocol ("civicvoices.org/certificates"). */
  checkAddress: string;
  /** Opens the check page for this very certificate. */
  qr: { size: number; path: string };
};

/**
 * The certificate itself: ink on paper, landscape. Everything is sized in `--u`, one percent of the sheet's width
 * (the print styles also fit it to the page's height), so the screen, A4 and Letter show the same composition. On a
 * phone it stacks and grows as tall as it needs. It reads just as well in black and white.
 */
export function CertificateSheet({ name, courseTitle, lessonCount, completedAt, code, checkAddress, qr }: CertificateSheetProps) {
  const label = certificateLabel(code);
  return (
    <div className="certificate-page @container mx-auto w-full max-w-4xl">
      <article
        aria-label="Certificate of completion"
        style={PAPER_TOKENS}
        className={cn(
          "certificate relative isolate flex w-full flex-col bg-(--sheet) p-[max(0.625rem,2.3*var(--u))] text-midnight shadow-xl ring-1 ring-black/10 [--sheet:#fffdf8] print:[--sheet:white]",
          "[--u:1cqw] [print-color-adjust:exact] [-webkit-print-color-adjust:exact] @2xl:aspect-[11/8.5]",
        )}
      >
        <div className="relative flex flex-1 flex-col border-[max(2px,0.32*var(--u))] border-midnight px-[max(1.25rem,5*var(--u))] pt-[max(1.75rem,3.6*var(--u))] pb-[max(1.25rem,2.7*var(--u))]">
          <Frame />

          <header className="flex items-center justify-center gap-[max(0.5rem,1*var(--u))]">
            <LogoMark className="size-[max(1.75rem,3.6*var(--u))]" />
            <span className="font-display text-[max(1.125rem,2.2*var(--u))] leading-none font-semibold tracking-tight">
              Civic <em className="font-medium text-primary">Voices</em>
            </span>
          </header>

          <div className="my-auto flex flex-col items-center py-[max(1.75rem,2*var(--u))] text-center">
            <h2 className="flex items-center gap-[max(0.625rem,1.6*var(--u))] font-sans text-[max(0.6875rem,1.45*var(--u))] font-bold tracking-[0.26em] uppercase">
              <span aria-hidden className="h-px w-[max(1rem,5*var(--u))] bg-midnight/45" />
              Certificate of completion
              <span aria-hidden className="h-px w-[max(1rem,5*var(--u))] bg-midnight/45" />
            </h2>
            <p className="mt-[max(1.25rem,2.6*var(--u))] font-display text-[max(1rem,1.9*var(--u))] italic">This certifies that</p>
            <p className="mt-[max(0.5rem,0.9*var(--u))] flex max-w-full items-center justify-center gap-[max(0.375rem,1.4*var(--u))]">
              <SpeechBracket className="h-[max(2.5rem,6.6*var(--u))]" />
              <span className={cn("min-w-0 font-display leading-[1.05] font-semibold tracking-[-0.03em] text-balance wrap-break-word", nameSize(name))}>{name}</span>
              <SpeechBracket side="close" className="h-[max(2.5rem,6.6*var(--u))]" />
            </p>
            <p className="mt-[max(0.75rem,1.4*var(--u))] font-display text-[max(1rem,1.9*var(--u))] italic">
              {lessonCount > 1 ? `completed all ${plural(lessonCount, "lesson")} of the course` : "completed the course"}
            </p>
            <p className={cn("mt-[max(0.5rem,0.9*var(--u))] max-w-[calc(70*var(--u))] font-display leading-[1.15] font-semibold tracking-[-0.02em] text-balance", titleSize(courseTitle))}>
              <span className="highlight-marker">{courseTitle}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 items-start gap-x-6 gap-y-7 @2xl:grid-cols-[1fr_auto_1fr] @2xl:items-end @2xl:gap-x-[calc(4*var(--u))]">
            <div className="text-center">
              <p className={cn(SMALL, "flex min-h-[3.4em] items-end justify-center border-b border-midnight/55 pb-[0.45em] font-semibold")}>
                <time dateTime={completedAt.toISOString()}>{formatClub(completedAt, "MMMM d, yyyy")}</time>
              </p>
              <p className={cn(LABEL, "mt-[0.7em]")}>Date completed</p>
            </div>
            <CertificateSeal className="order-first col-span-2 mx-auto size-[max(5rem,10.5*var(--u))] @2xl:order-none @2xl:col-span-1" />
            <div className="text-center">
              {/* Left blank on purpose: the advisor can sign a printed copy. */}
              <p className={cn(SMALL, "min-h-[3.4em] border-b border-midnight/55")} aria-hidden />
              <p className={cn(LABEL, "mt-[0.7em]")}>
                {CLUB.advisor.name}, club {CLUB.advisor.title.toLowerCase()}
              </p>
            </div>
          </div>

          <footer className="mt-[max(1.5rem,2.4*var(--u))] flex flex-col items-center gap-3 border-t border-midnight/20 pt-[max(0.875rem,1.4*var(--u))] text-center @2xl:flex-row @2xl:justify-between @2xl:gap-[calc(3*var(--u))] @2xl:text-left">
            <div className="flex items-center gap-[max(0.75rem,1.3*var(--u))] text-left">
              <svg
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                role="img"
                aria-label="QR code that opens the page to check this certificate"
                shapeRendering="crispEdges"
                className="size-[max(3.5rem,6.2*var(--u))] shrink-0"
              >
                <path d={qr.path} fill="currentColor" />
              </svg>
              <div className={cn(SMALL, "min-w-0")}>
                <p className="font-mono font-semibold tracking-wider">{label}</p>
                <p className="mt-[0.2em] text-midnight/75">
                  Scan to check it, or enter this code at
                  <br />
                  <span className="wrap-anywhere"><WebAddress>{checkAddress}</WebAddress></span>
                </p>
              </div>
            </div>
            <p className={cn(SMALL, "text-midnight/75 @2xl:shrink-0 @2xl:text-right")}>
              <span className="font-semibold text-midnight">{CLUB.name}</span>
              <br />
              {CLUB.school}, {CLUB.city}
            </p>
          </footer>
        </div>
      </article>
    </div>
  );
}

/** A hairline inside the border with a quarter-round notch in each corner. */
function Frame() {
  const notch = "absolute size-[max(0.875rem,2.2*var(--u))] border-midnight/45 bg-(--sheet)";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-[max(4px,0.65*var(--u))] -z-10 border border-midnight/45">
      <span className={cn(notch, "-top-px -left-px rounded-br-full border-r border-b")} />
      <span className={cn(notch, "-top-px -right-px rounded-bl-full border-b border-l")} />
      <span className={cn(notch, "-bottom-px -left-px rounded-tr-full border-t border-r")} />
      <span className={cn(notch, "-right-px -bottom-px rounded-tl-full border-t border-l")} />
    </div>
  );
}
