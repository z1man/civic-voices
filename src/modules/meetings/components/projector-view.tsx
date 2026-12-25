"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Maximize, X } from "lucide-react";
import { WebAddress } from "@/components/shared/web-address";
import { LogoMark } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import { useQuietRefresh } from "@/hooks/use-quiet-refresh";
import { cn } from "@/lib/utils";
import { formatCountdownClock } from "../service";
import { useNow } from "./countdown";

export type ProjectorQr = { size: number; path: string };

export type ProjectorViewProps = {
  title: string;
  dateLabel: string;
  code: string;
  closesAt: string;
  openedAt: string;
  serverNow: number;
  /** e.g. "civicvoices.org/meetings/check-in" */
  typedUrl: string;
  qr: ProjectorQr;
  present: number;
};

function QrCode({ qr, className }: { qr: ProjectorQr; className?: string }) {
  const quiet = 2;
  const box = qr.size + quiet * 2;
  return (
    <svg
      viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
      role="img"
      aria-label="QR code that opens the check-in page with this code filled in"
      shapeRendering="crispEdges"
      className={cn("block", className)}
    >
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="white" />
      <path d={qr.path} fill="black" />
    </svg>
  );
}

/**
 * Fullscreen check-in screen for the room projector: huge code, QR code to the prefilled check-in page,
 * live countdown and the anonymous number of check-ins (never names). Fixed ink/paper colors so it reads
 * the same in light and dark mode; refreshes itself every 15 seconds while open. Stays mounted after
 * check-in closes so the screen can say so; `canLaunch` hides the button then.
 */
export function ProjectorView({ canLaunch = true, ...props }: ProjectorViewProps & { canLaunch?: boolean }) {
  const [open, setOpen] = useState(false);
  // The minutes on the page behind this screen may not be saved yet.
  const quietRefresh = useQuietRefresh({ whileTyping: true });
  const enteredFullscreen = useRef(false);

  const close = useCallback(() => {
    setOpen(false);
    if (enteredFullscreen.current && document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
    enteredFullscreen.current = false;
  }, []);

  function launch() {
    setOpen(true);
    // Requested inside the click handler so the browser treats it as a user gesture.
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      root
        .requestFullscreen()
        .then(() => {
          enteredFullscreen.current = true;
        })
        .catch(() => {
          // Fullscreen isn't allowed here; the overlay still fills the window.
        });
    }
  }

  useEffect(() => {
    if (!open) return;
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && enteredFullscreen.current) {
        enteredFullscreen.current = false;
        setOpen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    const refresh = window.setInterval(() => void quietRefresh(), 15_000);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.clearInterval(refresh);
    };
  }, [open, quietRefresh]);

  useEffect(
    () => () => {
      if (enteredFullscreen.current && document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    },
    [],
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      {canLaunch && (
        <Button type="button" size="lg" className="h-11 px-5" onClick={launch}>
          <Maximize aria-hidden data-icon="inline-start" />
          Projector view
        </Button>
      )}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 overflow-y-auto bg-midnight text-paper outline-none data-open:animate-in data-open:fade-in-0"
        >
          {open && <ProjectorScreen {...props} />}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ProjectorScreen({ title, dateLabel, code, closesAt, openedAt, serverNow, typedUrl, qr, present }: ProjectorViewProps) {
  const now = useNow(serverNow);
  const end = Date.parse(closesAt);
  const total = Math.max(1, end - Date.parse(openedAt));
  const remaining = Math.max(0, end - now);
  const closed = remaining <= 0;
  const [announcement, setAnnouncement] = useState("");
  const announced = useRef(new Set<number>());

  useEffect(() => {
    const milestone = closed ? 0 : remaining <= 60_000 ? 60_000 : remaining <= 5 * 60_000 ? 5 * 60_000 : null;
    if (milestone === null || announced.current.has(milestone)) return;
    announced.current.add(milestone);
    const text = milestone === 0 ? "Check-in is closed." : milestone === 60_000 ? "One minute left to check in." : "Five minutes left to check in.";
    const timer = window.setTimeout(() => setAnnouncement(text), 0);
    return () => window.clearTimeout(timer);
  }, [closed, remaining]);

  return (
    <div className="relative flex min-h-full flex-col">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 text-paper opacity-15 [--pattern-color:currentColor]" />
      <div className="relative flex items-center justify-between gap-4 px-6 pt-5 sm:px-10 sm:pt-8">
        <span className="flex items-center gap-3">
          <LogoMark variant="paper" className="size-10" />
          <span className="font-display text-2xl leading-none font-semibold tracking-tight">
            Civic <em className="font-medium text-sun">Voices</em>
          </span>
        </span>
        <DialogPrimitive.Close asChild>
          <Button type="button" variant="ghost" className="text-paper hover:bg-white/10 hover:text-paper">
            <X aria-hidden data-icon="inline-start" />
            Exit <span className="hidden sm:inline">(Esc)</span>
          </Button>
        </DialogPrimitive.Close>
      </div>

      <div className="relative grid flex-1 items-center gap-10 px-6 py-8 sm:px-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-16">
        <div className="@container min-w-0 space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-bold tracking-[0.2em] text-sun uppercase sm:text-base">Check in · {dateLabel}</p>
            <DialogPrimitive.Title className="font-display text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">{title}</DialogPrimitive.Title>
          </div>
          <div className={cn("transition-opacity motion-reduce:transition-none", closed && "opacity-35")}>
            <p className="text-sm font-semibold tracking-[0.16em] text-paper/70 uppercase">Your code</p>
            {/* Six characters fill the column, whatever the size of the screen. */}
            <p translate="no" className="mt-1 font-mono text-[min(22cqi,10rem)] leading-none font-bold tracking-[0.12em] whitespace-nowrap text-paper">
              <span aria-hidden>{code}</span>
              <span className="sr-only">{code.split("").join(" ")}</span>
            </p>
          </div>
          <ol className="grid gap-2 text-lg text-paper/85 sm:text-xl">
            <li>
              <span className="font-semibold text-paper">1.</span> Scan the QR code, or go to <strong className="font-semibold break-words text-sun"><WebAddress>{typedUrl}</WebAddress></strong>
            </li>
            <li>
              <span className="font-semibold text-paper">2.</span> Enter the code and tap <strong className="font-semibold text-paper">Check in</strong>
            </li>
          </ol>
        </div>

        <div className="flex flex-col items-center gap-6">
          <div className={cn("rounded-3xl bg-white p-4 shadow-2xl transition-opacity motion-reduce:transition-none sm:p-5", closed && "opacity-35")}>
            <QrCode qr={qr} className="size-[min(52vw,22rem)] lg:size-[min(32vw,26rem)]" />
          </div>
        </div>
      </div>

      <div className="relative grid gap-4 px-6 pb-8 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <p className="text-2xl font-semibold sm:text-3xl">
            {closed ? (
              <span className="text-sun">Check-in is closed</span>
            ) : (
              <>
                Closes in{" "}
                <span role="timer" aria-live="off" suppressHydrationWarning className="font-mono text-sun tabular-nums">
                  {formatCountdownClock(remaining)}
                </span>
              </>
            )}
          </p>
          <p className="text-lg text-paper/80 sm:text-xl">
            <span className="font-display text-3xl font-semibold text-paper tabular-nums sm:text-4xl">{present}</span>{" "}
            {present === 1 ? "member" : "members"} checked in
          </p>
        </div>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-sun transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
            style={{ width: `${Math.round((remaining / total) * 1000) / 10}%` }}
          />
        </div>
        {closed && <p className="text-paper/80">Missed it? A club leader can mark you present.</p>}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
