"use client";

import { Files, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDay } from "@/lib/dates";
import { countWords, plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { Notice, OutsideLink } from "./bits";
import { KEEP_HOURS } from "./device-copy";
import type { DraftSaver, DraftSnapshot, OtherText } from "./draft-saver";

const when = (savedAt: string) => `${formatDay(new Date(savedAt))} at ${formatClub(savedAt, "h:mm a")}`;
const length = (text: { body: string }) => plural(countWords(text.body), "word");

/**
 * Two texts of the same student: the one in the editor and one from another tab or device. While the student has to
 * choose (`conflict`) saving is paused. Afterwards the other one stays at hand (`aside`) until the page is left.
 */
export function VersionsNotice({ draft: { text, conflict, aside }, onCompare, onDismiss }: { draft: DraftSnapshot; onCompare: () => void; onDismiss: () => void }) {
  if (conflict) {
    return (
      <Notice
        icon={Files}
        kind="warning"
        title="There are two versions of your work"
        action={
          <Button type="button" size="sm" onClick={onCompare}>
            Compare and choose
          </Button>
        }
      >
        <p>You also changed it in another tab or on another device. Nothing is replaced until you choose, so saving is paused.</p>
        <ul className="mt-1.5 list-disc pl-4">
          <li>
            In this editor: {length(text)}, kept on this device for {KEEP_HOURS} hours
          </li>
          <li>
            Saved{conflict.savedAt && ` ${when(conflict.savedAt)}`}: {length(conflict)}
          </li>
        </ul>
      </Notice>
    );
  }
  if (!aside) return null;
  return (
    <Notice
      icon={History}
      title="The other version is still here"
      action={
        <>
          <Button type="button" size="sm" variant="outline" onClick={onCompare}>
            See both versions
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
            Got it
          </Button>
        </>
      }
    >
      Changed your mind? You can switch until you leave this page.
    </Notice>
  );
}

function Version({ title, note, body, linkUrl, action }: { title: string; note: string; body: string; linkUrl: string | null; action: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10">
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
      <div
        role="group"
        aria-label={`Text: ${title}`}
        tabIndex={0}
        className="max-h-[16dvh] overflow-y-auto rounded-lg bg-muted/50 p-3 text-sm leading-relaxed break-words whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-[42vh] md:max-h-none"
      >
        {body.trim() || "(No text)"}
      </div>
      {linkUrl && <OutsideLink href={linkUrl} className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4" />}
      <div className="mt-auto">{action}</div>
    </section>
  );
}

/** Both texts next to each other, each with its button. */
export function VersionsDialog({
  open,
  onOpenChange,
  draft: { text, conflict, aside },
  saver,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: DraftSnapshot;
  saver: DraftSaver;
  /** The notice that opened this may be gone by now, so the page decides where the keyboard goes. */
  onClosed: () => void;
}) {
  const other: OtherText | null = conflict ?? aside;
  const choose = (task: () => void) => () => {
    task();
    onOpenChange(false);
  };
  const { linkUrl } = saver.current();
  return (
    <Dialog open={open && other !== null} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[94dvh] overflow-y-auto sm:max-w-4xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-semibold">Which version do you want to keep?</DialogTitle>
          <DialogDescription>Both are yours. You go on with the one you choose, and can still switch until you leave the page.</DialogDescription>
        </DialogHeader>
        {other && (
          <div className="grid gap-4 md:grid-cols-2">
            <Version
              title="In this editor"
              note={length(text)}
              body={text.body}
              linkUrl={linkUrl || null}
              action={
                <Button type="button" variant="outline" className="w-full" onClick={choose(conflict ? saver.keepMine : saver.dismissAside)}>
                  Keep the text in this editor
                </Button>
              }
            />
            <Version
              title={conflict ? "Saved in another tab or on another device" : "The other version"}
              note={[length(other), other.savedAt && `saved ${when(other.savedAt)}`].filter(Boolean).join(", ")}
              body={other.body}
              linkUrl={other.linkUrl}
              action={
                <Button type="button" variant="outline" className="w-full" onClick={choose(conflict ? saver.takeStored : saver.swap)}>
                  Use the other version
                </Button>
              }
            />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {conflict ? "Decide later" : "Close"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
