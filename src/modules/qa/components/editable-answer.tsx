"use client";

import { useCallback, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnswerForm } from "./answer-form";
import { DeleteAnswerButton } from "./delete-buttons";

export type EditableAnswerProps = {
  answerId: string;
  body: string;
  canEdit: boolean;
  canDelete: boolean;
  /** Server-rendered actions for the footer (helpful, accept, report, moderate). */
  footer: React.ReactNode;
  /** The rendered answer (Markdown), shown while not editing. */
  children: React.ReactNode;
};

/** Switches one answer between reading and inline editing; focus returns to "Edit" afterwards. */
export function EditableAnswer({ answerId, body, canEdit, canDelete, footer, children }: EditableAnswerProps) {
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const finish = useCallback(() => {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }, []);

  if (editing) {
    return (
      <div className="mt-3">
        <AnswerForm mode="edit" answerId={answerId} defaultBody={body} onDone={finish} />
      </div>
    );
  }
  return (
    <>
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
        {footer}
        {(canEdit || canDelete) && (
          <div className="ml-auto flex items-center gap-1">
            {canEdit && (
              <Button ref={editButton} type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <Pencil aria-hidden data-icon="inline-start" />
                Edit
              </Button>
            )}
            {canDelete && <DeleteAnswerButton answerId={answerId} />}
          </div>
        )}
      </div>
    </>
  );
}
