import { WebAddress } from "@/components/shared/web-address";
import { LogoMark } from "@/components/site/logo";
import { CLUB } from "@/config/club";
import { ROLE_LABELS, type Role } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { QrMatrix } from "../../qr";

export type InviteCardData = {
  code: string;
  /** Host + path shown for typing, e.g. "civicvoices.org/signup". */
  typedUrl: string;
  role: Role;
  expiresAt: Date | null;
  qr: QrMatrix;
};

export type InviteCardSize = "lg" | "md" | "sm";

function QrSvg({ qr, className }: { qr: QrMatrix; className?: string }) {
  const quiet = 2;
  const box = qr.size + quiet * 2;
  return (
    <svg
      viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
      role="img"
      aria-label="QR code that opens the Civic Voices sign-up page with this invite code"
      shapeRendering="crispEdges"
      className={cn("block shrink-0", className)}
    >
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="white" />
      <path d={qr.path} fill="black" />
    </svg>
  );
}

const EYEBROW = "text-[0.625rem] font-bold tracking-[0.18em] text-midnight/60 uppercase";

function Band({ role, compact }: { role: Role; compact?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 bg-midnight text-paper", compact ? "px-4 py-2" : "px-5 py-3.5 sm:px-6")}>
      <span className="flex items-center gap-2">
        <LogoMark variant="paper" className={compact ? "size-6" : "size-8"} />
        <span className={cn("font-display leading-none font-semibold tracking-tight", compact ? "text-base" : "text-lg")}>
          Civic <em className="font-medium text-sun">Voices</em>
        </span>
      </span>
      <span className="rounded-full bg-white/10 px-2.5 py-1 text-[0.625rem] font-bold tracking-[0.16em] text-sun uppercase">
        {role === "member" ? "Invitation" : `${ROLE_LABELS[role].replace("Student ", "")} invite`}
      </span>
    </div>
  );
}

function Code({ code, size }: { code: string; size: InviteCardSize }) {
  return (
    <div className={cn("rounded-xl border-2 border-dashed border-midnight/25 text-center", size === "sm" ? "px-2 py-1.5" : "px-4 py-3")}>
      <p className={EYEBROW}>Invite code</p>
      <p
        translate="no"
        className={cn(
          "font-mono font-bold tracking-[0.1em] whitespace-nowrap text-midnight",
          size === "lg" ? "text-[1.75rem] sm:text-3xl" : size === "md" ? "text-xl" : "text-base",
        )}
      >
        {code}
      </p>
    </div>
  );
}

function Footer({ expiresAt, compact }: { expiresAt: Date | null; compact?: boolean }) {
  const expiry = expiresAt ? `Use by ${formatClub(expiresAt, "MMM d, yyyy")}` : "No expiry date";
  return (
    <div className={cn("mt-auto border-t border-midnight/10 bg-paper text-midnight/75", compact ? "px-4 py-1.5 text-[0.625rem]" : "px-5 py-3 text-xs sm:px-6")}>
      {compact ? (
        <p>
          {expiry} · No email or photo needed
        </p>
      ) : (
        <>
          <p className="font-semibold text-midnight">
            {CLUB.schedule.weekdayLabel} · {CLUB.schedule.timeLabel} · {CLUB.schedule.location}
          </p>
          <p className="mt-0.5">{expiry} · We never ask for your email or a photo.</p>
        </>
      )}
    </div>
  );
}

const STEP_NUMBER = "grid size-5 shrink-0 place-items-center rounded-full bg-midnight text-[0.6875rem] font-bold text-paper";

/**
 * Printable invite card (fixed ink-on-paper colors in light and dark mode). `lg` = one per page,
 * `md` = four per letter page, `sm` = eight per page (compact). Cards have dashed edges for cutting.
 */
export function InviteCard({ data, size }: { data: InviteCardData; size: InviteCardSize }) {
  const frame = cn(
    "invite-card relative flex break-inside-avoid flex-col overflow-hidden bg-white text-midnight [print-color-adjust:exact] [-webkit-print-color-adjust:exact]",
    size === "lg"
      ? "mx-auto w-full max-w-[34rem] rounded-2xl shadow-lg ring-1 ring-black/10 print:w-[6.5in] print:max-w-none print:shadow-none"
      : "w-full rounded-xl shadow-sm ring-1 ring-black/10 print:rounded-none print:shadow-none print:ring-0 print:outline-1 print:outline-black/40 print:outline-dashed",
    size === "md" && "print:h-[4.65in]",
    size === "sm" && "print:h-[2.3in]",
  );

  if (size === "sm") {
    return (
      <article className={frame} aria-label="Invite card">
        <Band role={data.role} compact />
        <div className="flex flex-1 items-center gap-3 px-4 py-2.5">
          <QrSvg qr={data.qr} className="size-[5.5rem]" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="font-display text-sm leading-snug font-semibold">
              You&apos;re invited! Scan, or visit <span className="font-sans font-bold [overflow-wrap:anywhere]"><WebAddress>{data.typedUrl}</WebAddress></span>
            </p>
            <Code code={data.code} size="sm" />
          </div>
        </div>
        <Footer expiresAt={data.expiresAt} compact />
      </article>
    );
  }

  const lg = size === "lg";
  return (
    <article className={frame} aria-label="Invite card">
      <Band role={data.role} />
      <div className={cn("grid flex-1 content-center", lg ? "gap-6 px-5 py-6 sm:px-6" : "gap-4 px-5 py-4")}>
        <div>
          <p className={EYEBROW}>You&apos;re invited</p>
          <h2 className={cn("mt-1 font-display leading-tight font-semibold tracking-tight text-midnight", lg ? "text-3xl sm:text-[2rem]" : "text-2xl")}>
            Join <em className="font-medium">Civic Voices</em>
          </h2>
          <p className={cn("mt-1.5 text-midnight/75", lg ? "text-sm" : "text-xs")}>
            The {CLUB.school} club for writing, public speaking, and community engagement.
          </p>
        </div>
        <div className={cn("grid grid-cols-[auto_minmax(0,1fr)] items-center", lg ? "gap-5" : "gap-3.5")}>
          <QrSvg qr={data.qr} className={lg ? "size-36 sm:size-40" : "size-28"} />
          <ol className={cn("grid", lg ? "gap-3 text-sm" : "gap-2 text-xs")}>
            <li className="flex gap-2.5">
              <span aria-hidden className={STEP_NUMBER}>
                1
              </span>
              <span>
                Scan the code with a camera, or go to <strong className="font-bold [overflow-wrap:anywhere]"><WebAddress>{data.typedUrl}</WebAddress></strong>
              </span>
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden className={STEP_NUMBER}>
                2
              </span>
              <span>Enter the invite code below (scanning fills it in).</span>
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden className={STEP_NUMBER}>
                3
              </span>
              <span>Pick a username and a display name: first name + last initial.</span>
            </li>
          </ol>
        </div>
        <Code code={data.code} size={size} />
      </div>
      <Footer expiresAt={data.expiresAt} />
    </article>
  );
}
