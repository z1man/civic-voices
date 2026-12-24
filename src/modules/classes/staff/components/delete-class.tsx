"use client";

import { useId, useState } from "react";
import { Trash2 } from "lucide-react";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { deleteClassAction } from "../actions";
import { BusyButton } from "./form";

const normalize = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();

/** Deleting is for classes that never really ran: the title has to be typed, and the server checks everything again. */
export function DeleteClassDialog({ classId, title, students }: { classId: string; title: string; students: number }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const { pending, result, run, reset } = useServerAction();

  function change(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setTyped("");
      reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button type="button" variant="destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete class
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => deleteClassAction(classId, typed), { toastError: false });
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-xl leading-tight font-semibold">Delete “{title}”?</DialogTitle>
            <DialogDescription>
              Its sessions, attendance, materials, assignments, and updates are deleted for good
              {students > 0 ? `, and ${plural(students, "student")} ${students === 1 ? "loses" : "lose"} access` : ""}. XP that students earned stays.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-title`}>Type the class title to confirm</Label>
            <Input id={`${id}-title`} value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={title} autoComplete="off" spellCheck={false} />
          </div>
          <FormMessage result={result && !result.ok ? result : null} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Keep class
              </Button>
            </DialogClose>
            <BusyButton
              type="submit"
              variant="destructive"
              busy={pending}
              disabled={normalize(typed) !== normalize(title)}
              className="bg-destructive text-white hover:bg-destructive/90 dark:text-background"
            >
              Delete class
            </BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
