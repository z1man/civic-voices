"use client";

import { useState } from "react";
import { CircleCheck, EyeOff, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveReportAction } from "../../actions";
import { NoteDialog } from "../note-dialog";
import { useActionRunner } from "../use-action-runner";

type Mode = "hide" | "dismiss" | "resolve";

/** Close an open report: hide the content, dismiss (keep it up), or mark resolved — each with a note. */
export function ReportActions({ reportId, canHide, isUserReport }: { reportId: string; canHide: boolean; isUserReport: boolean }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const runner = useActionRunner<undefined>();

  const copy: Record<Mode, { title: string; description: string; confirm: string; destructive?: boolean; placeholder: string }> = {
    hide: {
      title: "Hide the content and close this report?",
      description: "Members won't see it anymore (moderators and the author still can). Other open reports about it are closed too.",
      confirm: "Hide & resolve",
      destructive: true,
      placeholder: "e.g. Unkind comment about a classmate",
    },
    dismiss: {
      title: "Dismiss this report?",
      description: isUserReport
        ? "Nothing changes for the member. Use this when the report isn't a real problem."
        : "The content stays up. Use this when it doesn't break the community guidelines.",
      confirm: "Dismiss report",
      placeholder: "e.g. Friendly disagreement, not bullying",
    },
    resolve: {
      title: "Mark this report as resolved?",
      description: isUserReport
        ? "Use this after you've followed up — for example, talking with the member or pausing their account."
        : "The content doesn't change. Use this when you handled it another way, like talking with the author.",
      confirm: "Mark resolved",
      placeholder: "e.g. Talked with both students after the meeting",
    },
  };
  const current = mode ? copy[mode] : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canHide && (
        <Button type="button" onClick={() => setMode("hide")} disabled={runner.pending} className="h-10 sm:h-9">
          <EyeOff aria-hidden data-icon="inline-start" />
          Hide content
        </Button>
      )}
      <Button
        type="button"
        variant={canHide ? "outline" : "default"}
        onClick={() => setMode("resolve")}
        disabled={runner.pending}
        className="h-10 sm:h-9"
      >
        <CircleCheck aria-hidden data-icon="inline-start" />
        Mark resolved
      </Button>
      <Button type="button" variant="ghost" onClick={() => setMode("dismiss")} disabled={runner.pending} className="h-10 text-muted-foreground sm:h-9">
        <Undo2 aria-hidden data-icon="inline-start" />
        Dismiss
      </Button>
      {mode && current && (
        <NoteDialog
          key={mode}
          open
          onOpenChange={(open) => {
            if (!open) {
              setMode(null);
              runner.reset();
            }
          }}
          title={current.title}
          description={current.description}
          confirmLabel={current.confirm}
          destructive={current.destructive}
          notePlaceholder={current.placeholder}
          noteHint="optional — the reporter never sees it"
          pending={runner.pending}
          result={runner.result}
          onConfirm={(note) =>
            runner.run(
              () =>
                resolveReportAction({
                  reportId,
                  outcome: mode === "dismiss" ? "dismissed" : "resolved",
                  contentStatus: mode === "hide" ? "hidden" : undefined,
                  note: note || undefined,
                }),
              { onSuccess: () => setMode(null) },
            )
          }
        />
      )}
    </div>
  );
}
