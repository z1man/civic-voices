"use client";

import { useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { UnsavedGuard } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";
import { saveRecapAction } from "../../actions";
import { EVENT_LIMITS } from "../../constants";
import { BusyButton, SaveBar, SaveStatus, useFocusInvalid } from "./form";

/** The recap members read on the event page. Saving an empty one takes it down. Same version check as the details. */
export function RecapForm({
  eventId,
  version: opened,
  recap,
  children,
}: {
  eventId: string;
  version: number;
  recap: string;
  /** Panels for the side column. */
  children?: React.ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const reloading = useRef(false);
  const [text, setText] = useState(recap);
  const [saved, setSaved] = useState(recap);
  const [version, setVersion] = useState(opened);
  const { pending, result, run } = useServerAction<{ version: number }>();
  useFocusInvalid(result, form);
  const dirty = text !== saved;
  const conflict = getFieldError(result, "version") === "conflict";
  const posted = saved.trim() !== "";
  const removing = posted && text.trim() === "";

  function save() {
    if (pending || conflict || !dirty) return;
    const sent = text;
    run(() => saveRecapAction({ eventId, version, recap: sent }), {
      // The save bar confirms; a toast would cover its button.
      toastError: false,
      toastSuccess: false,
      onSuccess: (data) => {
        setSaved(sent);
        setVersion(data.version);
      },
    });
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s") {
          event.preventDefault();
          save();
        }
      }}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <MarkdownEditor
          name="recap"
          label="Recap"
          value={text}
          onValueChange={setText}
          rows={14}
          maxLength={EVENT_LIMITS.recap}
          placeholder={"What happened\n\nThe best moment\n\nWhat we'd do again, or differently"}
          helperText="Members read this on the event page. Use display names, never full names, and leave out anything someone would want to keep private."
          error={getFieldError(result, "recap")}
          className="min-w-0"
        />
        <aside aria-label="About recaps" className="grid min-w-0 gap-5">
          {children}
        </aside>
      </div>
      <SaveBar
        status={<SaveStatus pending={pending} dirty={dirty} saved={posted} clean={posted ? "The recap is on the event page" : "No recap yet"} />}
        error={result && !result.ok && dirty ? result.error : undefined}
      >
        {conflict ? (
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={() => {
              reloading.current = true;
              window.location.reload();
            }}
          >
            <RotateCw aria-hidden data-icon="inline-start" />
            Load the latest version
          </Button>
        ) : (
          <BusyButton type="submit" size="lg" busy={pending} busyLabel="Saving…" disabled={!dirty}>
            {removing ? "Take down recap" : posted ? "Save recap" : "Post recap"}
          </BusyButton>
        )}
      </SaveBar>
      <UnsavedGuard dirty={dirty} off={reloading} />
    </form>
  );
}
