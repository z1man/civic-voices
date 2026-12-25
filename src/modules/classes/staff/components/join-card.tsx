"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Maximize, RefreshCw, X } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { WebAddress } from "@/components/shared/web-address";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { changeJoinCodeAction } from "../actions";

export type Qr = { size: number; path: string };

function QrCode({ qr, label, className }: { qr: Qr; label: string; className?: string }) {
  const quiet = 2;
  const box = qr.size + quiet * 2;
  return (
    <svg viewBox={`${-quiet} ${-quiet} ${box} ${box}`} role="img" aria-label={label} shapeRendering="crispEdges" className={cn("block", className)}>
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="white" />
      <path d={qr.path} fill="black" />
    </svg>
  );
}

/** Read letter by letter by screen readers. */
function Code({ code, className }: { code: string; className?: string }) {
  return (
    <p translate="no" className={cn("font-mono font-bold whitespace-nowrap", className)}>
      <span aria-hidden>{code}</span>
      <span className="sr-only">{code.split("").join(" ")}</span>
    </p>
  );
}

export type JoinCardProps = {
  classId: string;
  title: string;
  code: string;
  /** `<origin>/classes/join?code=…` */
  url: string;
  /** What people type, without the code: "civicvoices.example/classes/join". */
  typedUrl: string;
  qr: Qr;
  /** The code only works once the class is published. */
  draft: boolean;
};

/** The class code: share it, put it on the projector, or replace it. */
export function JoinCard({ classId, title, code, url, typedUrl, qr, draft }: JoinCardProps) {
  return (
    <div className="@container grid grid-cols-1 gap-4">
      <div className="flex flex-col items-start gap-4 @min-[15.5rem]:flex-row @min-[15.5rem]:items-center">
        <div className={cn("shrink-0 rounded-xl bg-white p-1.5 ring-1 ring-foreground/10", draft && "opacity-50")}>
          <QrCode qr={qr} label="QR code that opens the join page with this code filled in" className="size-24" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Class code</p>
          <Code code={code} className="mt-0.5 text-[1.75rem] leading-tight tracking-[0.1em]" />
          <p className="mt-1 text-xs break-words text-muted-foreground">
            {draft ? "Starts working when you publish the class." : <>Students enter it at <WebAddress>{typedUrl}</WebAddress></>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <CopyButton value={url} label="Copy join link" toastMessage="Join link copied." />
        {!draft && <JoinScreen title={title} code={code} typedUrl={typedUrl} qr={qr} />}
        <ConfirmDialog
          title="Make a new class code?"
          description="The code, link, and QR code you've shared stop working right away. Students who are already in the class stay in it."
          confirmLabel="Make a new code"
          onConfirm={() => changeJoinCodeAction(classId)}
          trigger={
            <Button type="button" variant="ghost" size="sm">
              <RefreshCw aria-hidden data-icon="inline-start" />
              New code
            </Button>
          }
        />
      </div>
    </div>
  );
}

/** The code and QR code filling the window, for a projector. Fixed colors, so it reads the same in dark mode. */
function JoinScreen({ title, code, typedUrl, qr }: Pick<JoinCardProps, "title" | "code" | "typedUrl" | "qr">) {
  const [open, setOpen] = useState(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Maximize aria-hidden data-icon="inline-start" />
          Show on screen
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 overflow-y-auto bg-midnight text-paper outline-none data-open:animate-in data-open:fade-in-0"
        >
          <div className="flex min-h-full flex-col gap-8 px-6 py-6 sm:px-12 sm:py-10">
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-[0.2em] text-sun uppercase">Join the class</p>
                <DialogPrimitive.Title className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">{title}</DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close asChild>
                <Button type="button" variant="ghost" className="shrink-0 text-paper hover:bg-white/10 hover:text-paper">
                  <X aria-hidden data-icon="inline-start" />
                  Close
                </Button>
              </DialogPrimitive.Close>
            </div>
            <div className="grid flex-1 items-center gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
              <div className="@container min-w-0 space-y-6">
                <div>
                  <p className="text-sm font-semibold tracking-[0.16em] text-paper/70 uppercase">Class code</p>
                  {/* Six characters fill the column, whatever the size of the screen. */}
                  <Code code={code} className="mt-1 text-[min(22cqi,9rem)] leading-none tracking-[0.1em]" />
                </div>
                <ol className="grid gap-2 text-lg text-paper/85 sm:text-xl">
                  <li>
                    <span className="font-semibold text-paper">1.</span> Scan the QR code, or go to <strong className="font-semibold break-words text-sun"><WebAddress>{typedUrl}</WebAddress></strong>
                  </li>
                  <li>
                    <span className="font-semibold text-paper">2.</span> Sign in and enter the code
                  </li>
                  <li>
                    <span className="font-semibold text-paper">3.</span> Press <strong className="font-semibold text-paper">Join this class</strong>
                  </li>
                </ol>
              </div>
              <div className="flex justify-center">
                <div className="rounded-3xl bg-white p-4 shadow-2xl sm:p-5">
                  <QrCode qr={qr} label="QR code that opens the join page" className="size-[min(60vw,24rem)] lg:size-[min(30vw,26rem)]" />
                </div>
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
