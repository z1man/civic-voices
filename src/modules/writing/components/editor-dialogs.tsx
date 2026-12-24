"use client";

import { Suspense, use, useId, useState } from "react";
import dynamic from "next/dynamic";
import { Eye, Lock, MessageCircleHeart, ShieldCheck, type LucideIcon } from "lucide-react";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { tryAction } from "@/lib/actions";
import { FLAG_HINTS, GENRE_META, WRITING_LIMITS } from "../constants";
import type { SharedResult } from "../mutations";
import type { EditorResult } from "../actions";
import { displayTitle, sameWriting } from "../service";
import type { VersionText, Writing } from "../types";
import { DiffView } from "./diff-view";

const Markdown = dynamic(() => import("@/components/shared/markdown").then((module) => module.Markdown), {
  loading: () => <Skeleton className="h-24 w-full" />,
});

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opened it: keyboard users land there again when the dialog closes. */
  returnFocus: React.RefObject<HTMLElement | null>;
};

function focusBack(returnFocus: DialogProps["returnFocus"]) {
  return (event: Event) => {
    event.preventDefault();
    returnFocus.current?.focus();
  };
}

// ---------------------------------------------------------------------------------------------
// Save a version
// ---------------------------------------------------------------------------------------------

function SaveVersionForm({ onSave, onDone }: { onSave: (note: string) => Promise<EditorResult<{ number: number; created: boolean }>>; onDone: () => void }) {
  const id = useId();
  const [note, setNote] = useState("");
  const { pending, run } = useServerAction<{ number: number; created: boolean }>();
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) run(() => onSave(note), { onSuccess: onDone });
      }}
    >
      <DialogHeader>
        <DialogTitle className="font-display text-xl font-semibold">Save a version</DialogTitle>
        <DialogDescription>A copy of your text as it is now. You can compare it or go back to it anytime. Only you can see your versions.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-note`}>
          What&apos;s in this version? <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input id={`${id}-note`} value={note} onChange={(event) => setNote(event.target.value)} maxLength={WRITING_LIMITS.versionNote} placeholder="For example: new ending" autoComplete="off" />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending && <Spinner aria-hidden data-icon="inline-start" />}
          Save version
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SaveVersionDialog({ open, onOpenChange, returnFocus, onSave }: DialogProps & { onSave: React.ComponentProps<typeof SaveVersionForm>["onSave"] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={focusBack(returnFocus)}>
        <SaveVersionForm onSave={onSave} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Ask for feedback
// ---------------------------------------------------------------------------------------------

function Point({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-berry-ink" />
      <span>{children}</span>
    </li>
  );
}

type ShareFormProps = {
  /** The version readers have now, when the writer shares newer text. */
  replaces: number | null;
  /** Members' pieces wait for a moderator first. */
  needsApproval: boolean;
  lastFocus: string;
  onShare: (input: { focus: string; acknowledgeFlags: boolean }) => Promise<EditorResult<SharedResult>>;
  onDone: () => void;
};

function ShareForm({ replaces, needsApproval, lastFocus, onShare, onDone }: ShareFormProps) {
  const id = useId();
  const [focus, setFocus] = useState(lastFocus);
  const [flags, setFlags] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const { pending, run } = useServerAction<SharedResult>();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    run(
      async () => {
        const result = await tryAction(onShare({ focus, acknowledgeFlags: flags.length > 0 }));
        const found = result.ok ? undefined : result.flags;
        if (found?.length) setFlags(found);
        setProblem(result.ok || found?.length ? null : result.error);
        return result;
      },
      { toastError: false, onSuccess: onDone },
    );
  }

  return (
    <form className="grid gap-5" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle className="font-display text-xl font-semibold">{replaces ? "Share your latest text?" : "Ask for feedback?"}</DialogTitle>
        <DialogDescription>
          {replaces
            ? `Readers will see this text instead of version ${replaces}. Feedback you already have stays with you.`
            : "This freezes a copy of your text and shows it to other members. They can send you a glow, a grow, and a question."}
        </DialogDescription>
      </DialogHeader>
      <ul className="grid gap-2.5 rounded-xl bg-muted/50 p-4 text-sm leading-relaxed">
        <Point icon={Eye}>
          <strong className="font-semibold">Every member can read this version until you take it back.</strong> It&apos;s never public.
        </Point>
        <Point icon={Lock}>You can keep writing. Changes you make after this stay private.</Point>
        <Point icon={MessageCircleHeart}>Feedback comes to you alone. Moderators can see it too, to keep it kind.</Point>
        {needsApproval && <Point icon={ShieldCheck}>A moderator reads your piece first, so it may take a little while.</Point>}
      </ul>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-focus`}>
          What should readers look for? <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id={`${id}-focus`}
          value={focus}
          onChange={(event) => setFocus(event.target.value)}
          maxLength={WRITING_LIMITS.focus}
          rows={2}
          placeholder="For example: Is my ending clear? Where did you get lost?"
          aria-describedby={`${id}-focus-hint`}
        />
        <p id={`${id}-focus-hint`} className="text-xs text-muted-foreground">
          Before you share, take out last names, addresses, phone numbers, and other private details.
        </p>
      </div>
      {flags.length > 0 && (
        <div role="alert" className="rounded-xl bg-sun-soft p-4 text-sm text-sun-ink ring-1 ring-sun/40 ring-inset">
          <p className="font-semibold text-foreground">Take one more look before you share</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {flags.map((flag) => (
              <li key={flag}>{FLAG_HINTS[flag] ?? "Something may need a second look."}</li>
            ))}
          </ul>
          <p className="mt-1.5">You can go back and change it. If it&apos;s fine as it is, a moderator reads it first.</p>
        </div>
      )}
      <FormMessage result={problem ? { ok: false, error: problem } : null} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onDone}>
          Keep writing
        </Button>
        <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending && <Spinner aria-hidden data-icon="inline-start" />}
          {flags.length > 0 ? "Share it anyway" : "Share this version"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ShareDialog({ open, onOpenChange, returnFocus, blockedReason, ...form }: DialogProps & Omit<ShareFormProps, "onDone"> & { blockedReason: string | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={focusBack(returnFocus)} className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        {blockedReason ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl font-semibold">Sharing isn&apos;t open for you yet</DialogTitle>
              <DialogDescription>{blockedReason}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Keep writing
              </Button>
            </DialogFooter>
          </>
        ) : (
          <ShareForm {...form} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Compare & restore
// ---------------------------------------------------------------------------------------------

export type Comparison = { number: number; loaded: Promise<{ version: VersionText } | { error: string }> };

type CompareProps = {
  comparison: Comparison;
  now: Writing;
  pending: boolean;
  onRestore?: (number: number) => void;
  onClose: () => void;
};

function CompareFooter({ onClose, children }: { onClose: () => void; children?: React.ReactNode }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onClose}>
        Close
      </Button>
      {children}
    </DialogFooter>
  );
}

function CompareBody({ comparison, now, pending, onRestore, onClose }: CompareProps) {
  const result = use(comparison.loaded);
  if ("error" in result) {
    return (
      <>
        <p role="alert" className="rounded-lg bg-destructive/8 px-3.5 py-3 text-sm font-medium text-destructive">
          {result.error}
        </p>
        <CompareFooter onClose={onClose} />
      </>
    );
  }
  const { version } = result;
  const region = "max-h-[52svh] overflow-y-auto rounded-lg bg-muted/40 p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <>
      <Tabs defaultValue="changes" className="min-w-0 gap-3">
        <TabsList>
          <TabsTrigger value="changes" className="text-muted-foreground">
            Changes
          </TabsTrigger>
          <TabsTrigger value="version" className="text-muted-foreground">
            Version {version.number}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="changes">
          <div tabIndex={0} role="region" aria-label="Changes" className={region}>
            {version.title !== now.title && (
              <p className="mb-3 text-sm">
                <span className="text-muted-foreground">Title: </span>
                <del className="text-coral-ink">{displayTitle(version.title)}</del> <ins className="text-leaf-ink underline-offset-2">{displayTitle(now.title)}</ins>
              </p>
            )}
            {version.genre !== now.genre && (
              <p className="mb-3 text-sm">
                <span className="text-muted-foreground">Kind of writing: </span>
                <del className="text-coral-ink">{GENRE_META[version.genre].label}</del> <ins className="text-leaf-ink underline-offset-2">{GENRE_META[now.genre].label}</ins>
              </p>
            )}
            <DiffView before={version.body} after={now.body} />
          </div>
        </TabsContent>
        <TabsContent value="version">
          <div tabIndex={0} role="region" aria-label={`Version ${version.number}`} className={region}>
            <p className="mb-3 font-display text-lg font-semibold">{displayTitle(version.title)}</p>
            <Markdown source={version.body} size="sm" />
          </div>
        </TabsContent>
      </Tabs>
      <CompareFooter onClose={onClose}>
        {onRestore && !sameWriting(version, now) && (
          <Button type="button" disabled={pending} aria-busy={pending || undefined} onClick={() => onRestore(version.number)}>
            {pending && <Spinner aria-hidden data-icon="inline-start" />}
            Restore version {version.number}
          </Button>
        )}
      </CompareFooter>
    </>
  );
}

/** A saved version next to the text on screen, unsaved words included. */
export function CompareDialog({
  open,
  onOpenChange,
  returnFocus,
  comparison,
  now,
  pending,
  onRestore,
}: DialogProps & Pick<CompareProps, "now" | "pending" | "onRestore"> & { comparison: Comparison | null }) {
  const onClose = () => onOpenChange(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={focusBack(returnFocus)} className="sm:max-w-3xl">
        {comparison && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl font-semibold">Version {comparison.number} and your text now</DialogTitle>
              <DialogDescription>
                {onRestore
                  ? "Going back is safe: the text you have now is saved as a version first."
                  : "What you added since then is underlined, and what you took out is crossed out."}
              </DialogDescription>
            </DialogHeader>
            <Suspense
              fallback={
                <>
                  <div aria-busy="true" aria-label="Loading the version" className="grid gap-2 py-6">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-11/12" />
                    <Skeleton className="h-4 w-4/5" />
                  </div>
                  <CompareFooter onClose={onClose} />
                </>
              }
            >
              <CompareBody comparison={comparison} now={now} pending={pending} onRestore={onRestore} onClose={onClose} />
            </Suspense>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
