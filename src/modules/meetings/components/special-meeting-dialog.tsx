"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { CLUB } from "@/config/club";
import { createSpecialMeetingAction, type MeetingFormState } from "../actions";
import { MEETING_LIMITS } from "../constants";

/**
 * "Add a special meeting" — date, time, title, location (+ optional notification to members). Opens the new
 * meeting's staff page afterwards, e.g. to open check-in for a session happening today.
 */
export function SpecialMeetingDialog({ today, minDate, maxDate }: { today: string; minDate: string; maxDate: string }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { state, pending, formProps } = useActionForm<MeetingFormState>(createSpecialMeetingAction, null);
  const handled = useRef<MeetingFormState>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Special meeting added.");
    router.push(`/admin/meetings/${state.data.date}`);
  }, [state, router]);

  const error = (field: string) => getFieldError(state, field);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button size="lg">
          <CalendarPlus aria-hidden data-icon="inline-start" />
          Add a special meeting
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form {...formProps} className="grid gap-5" noValidate>
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-2xl leading-tight font-semibold">Add a special meeting</DialogTitle>
            <DialogDescription>
              Workshops, guest speakers, volunteer days — anything outside the Tuesday schedule. Members can RSVP and check in like any
              meeting.
            </DialogDescription>
          </DialogHeader>
          <FormMessage result={state && !state.ok && !state.fieldErrors ? state : null} />
          <Field data-invalid={!!error("title") || undefined}>
            <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
            <Input
              id={`${id}-title`}
              name="title"
              required
              maxLength={MEETING_LIMITS.title}
              placeholder="e.g. Guest workshop: writing for the web"
              aria-invalid={!!error("title") || undefined}
            />
            <FieldError>{error("title")}</FieldError>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field data-invalid={!!error("date") || undefined}>
              <FieldLabel htmlFor={`${id}-date`}>Date</FieldLabel>
              <Input
                id={`${id}-date`}
                name="date"
                type="date"
                required
                defaultValue={today}
                min={minDate}
                max={maxDate}
                aria-invalid={!!error("date") || undefined}
              />
              <FieldError>{error("date")}</FieldError>
            </Field>
            <Field data-invalid={!!error("startTime") || undefined}>
              <FieldLabel htmlFor={`${id}-start`}>Starts</FieldLabel>
              <Input
                id={`${id}-start`}
                name="startTime"
                type="time"
                step={300}
                required
                defaultValue={CLUB.schedule.startTime}
                aria-invalid={!!error("startTime") || undefined}
              />
              <FieldError>{error("startTime")}</FieldError>
            </Field>
            <Field data-invalid={!!error("endTime") || undefined}>
              <FieldLabel htmlFor={`${id}-end`}>Ends</FieldLabel>
              <Input
                id={`${id}-end`}
                name="endTime"
                type="time"
                step={300}
                required
                defaultValue={CLUB.schedule.endTime}
                aria-invalid={!!error("endTime") || undefined}
              />
              <FieldError>{error("endTime")}</FieldError>
            </Field>
          </div>
          <Field data-invalid={!!error("location") || undefined}>
            <FieldLabel htmlFor={`${id}-location`}>Location</FieldLabel>
            <Input
              id={`${id}-location`}
              name="location"
              required
              maxLength={MEETING_LIMITS.location}
              defaultValue={CLUB.schedule.location}
              aria-invalid={!!error("location") || undefined}
              aria-describedby={`${id}-location-hint`}
            />
            <FieldDescription id={`${id}-location-hint`}>Pacific time. Everyone can see the title, date, and time on the public schedule. Another place is shown to members only.</FieldDescription>
            <FieldError>{error("location")}</FieldError>
          </Field>
          <Field orientation="horizontal">
            <Checkbox id={`${id}-notify`} name="notify" defaultChecked />
            <FieldLabel htmlFor={`${id}-notify`} className="font-normal">
              Send members an in-app notification about it
            </FieldLabel>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
              {pending && <Spinner aria-hidden data-icon="inline-start" />}
              {pending ? "Adding…" : "Add meeting"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
