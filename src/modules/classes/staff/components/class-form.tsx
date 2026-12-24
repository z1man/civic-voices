"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { NativeSelectOption } from "@/components/ui/native-select";
import { getEmoji } from "@/lib/emoji";
import { plural } from "@/lib/text";
import { tone as toneClasses, TONE_LABELS } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CLASS_EMOJIS, CLASS_LIMITS, CLASS_TONES, ENROLLMENT_META, ENROLLMENT_MODES } from "../../constants";
import { createClassAction, updateClassAction, type CreatedState, type SavedState } from "../actions";
import type { CourseOption } from "../queries";
import type { ClassDetails } from "../validation";
import { BusyButton, FormCard, SelectField, TextareaField, TextField, useSaved } from "./form";

type FieldsProps = {
  klass?: ClassDetails;
  state: CreatedState | SavedState;
};

function LookPicker({ klass }: Pick<FieldsProps, "klass">) {
  const [emoji, setEmoji] = useState<string>(klass?.emoji ?? "school");
  const [color, setColor] = useState<string>(klass?.tone ?? "grape");
  const option =
    "relative grid cursor-pointer place-items-center rounded-xl ring-1 ring-foreground/10 transition-colors hover:bg-muted has-[:checked]:bg-primary/8 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50";
  return (
    <div className="flex flex-col gap-5 @xl:flex-row @xl:items-start">
      <span aria-hidden className={cn("grid size-20 shrink-0 place-items-center rounded-2xl", toneClasses(color).softBg)}>
        <Emoji name={emoji} size={52} decorative />
      </span>
      <div className="grid min-w-0 gap-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Picture</legend>
          <div className="flex flex-wrap gap-2">
            {CLASS_EMOJIS.map((name) => (
              <label key={name} className={cn(option, "size-11")}>
                <input type="radio" name="emoji" value={name} checked={emoji === name} onChange={() => setEmoji(name)} className="sr-only" />
                <Emoji name={name} size={28} label={getEmoji(name)?.label} />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Color</legend>
          <div className="flex flex-wrap gap-2">
            {CLASS_TONES.map((name) => (
              <label key={name} className={cn(option, "size-10 rounded-full")}>
                <input type="radio" name="tone" value={name} checked={color === name} onChange={() => setColor(name)} className="sr-only" />
                <span aria-hidden className={cn("size-6 rounded-full", toneClasses(name).fill)} />
                <span className="sr-only">{TONE_LABELS[name]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}

function ClassFields({ klass, state }: FieldsProps) {
  const error = (field: string) => getFieldError(state, field);
  return (
    <>
      <FormCard title="About the class" description="Anyone who may join sees this before they do, so keep rooms, links, and names out of it.">
        <TextField
          label="Title"
          name="title"
          required
          maxLength={CLASS_LIMITS.title}
          defaultValue={klass?.title}
          placeholder="e.g. Persuasive Writing, Spring 2027"
          error={error("title")}
        />
        <TextareaField
          label="Short summary"
          name="summary"
          required
          rows={2}
          maxLength={CLASS_LIMITS.summary}
          defaultValue={klass?.summary}
          hint="One or two sentences, shown on class cards."
          error={error("summary")}
        />
        <MarkdownEditor
          name="description"
          label="Description"
          rows={6}
          maxLength={CLASS_LIMITS.description}
          defaultValue={klass?.description}
          placeholder={"What students will learn\n\nWhat to bring\n\nHow the class works"}
          helperText="Optional. What students will learn, who it's for, and what you expect."
          error={error("description")}
        />
        <LookPicker klass={klass} />
      </FormCard>

      <FormCard title="Who can join">
        <fieldset>
          <legend className="sr-only">How students join</legend>
          <div className="grid gap-2 @2xl:grid-cols-3">
            {ENROLLMENT_MODES.map((mode) => (
              <label
                key={mode}
                className="relative flex cursor-pointer gap-3 rounded-lg p-3.5 ring-1 ring-foreground/10 transition-colors hover:bg-muted/60 has-[:checked]:bg-primary/6 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
              >
                <input
                  type="radio"
                  name="enrollment"
                  value={mode}
                  defaultChecked={(klass?.enrollment ?? "code") === mode}
                  className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
                />
                <span className="grid content-start gap-0.5">
                  <span className="text-sm leading-snug font-medium">{ENROLLMENT_META[mode].label}</span>
                  <span className="text-xs leading-relaxed text-muted-foreground">{ENROLLMENT_META[mode].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <TextField
          label="Size limit"
          optional
          name="capacity"
          type="number"
          inputMode="numeric"
          min={1}
          max={CLASS_LIMITS.capacity}
          defaultValue={klass?.capacity ?? ""}
          hint="The most students the class can have. Leave it empty for no limit."
          error={error("capacity")}
          fieldClassName="max-w-xs"
        />
      </FormCard>

      <FormCard title="When and where" description="The usual arrangements. Each session has its own date, and can use a different place or room.">
        <TextField
          label="Schedule"
          optional
          name="scheduleNote"
          maxLength={CLASS_LIMITS.scheduleNote}
          defaultValue={klass?.scheduleNote}
          placeholder="e.g. Wednesdays, 4:30–5:30 PM"
          hint="Shown to anyone who may join."
          error={error("scheduleNote")}
        />
        <div className="grid gap-5 @xl:grid-cols-2">
          <TextField
            label="Place"
            optional
            name="location"
            maxLength={CLASS_LIMITS.location}
            defaultValue={klass?.location}
            placeholder="e.g. Room 204"
            hint={klass ? "Only people in the class see it. Students aren't told when it changes, so post an update." : "Only people in the class see it."}
            error={error("location")}
          />
          <TextField
            label="Online room"
            optional
            name="onlineUrl"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            maxLength={CLASS_LIMITS.url}
            defaultValue={klass?.onlineUrl ?? ""}
            placeholder="https://"
            hint="A meeting link from a tool the school has approved. Students can open it from 15 minutes before a session."
            error={error("onlineUrl")}
          />
        </div>
      </FormCard>
    </>
  );
}

/** Create a draft class, optionally following a published course. */
export function NewClassForm({ courses }: { courses: CourseOption[] }) {
  const router = useRouter();
  const { state, pending, formProps } = useActionForm<CreatedState>(createClassAction, null);
  const open = useCallback(({ id }: { id: string }) => router.push(`/admin/classes/${id}`), [router]);
  useSaved(state, open);
  const [courseId, setCourseId] = useState("");
  const course = courses.find((item) => item.id === courseId);
  return (
    <form {...formProps} noValidate className="@container grid gap-5">
      <ClassFields state={state} />
      <FormCard title="Follow a course" description="Build the class around one of the club's self-paced courses. You can add or remove materials later.">
        {courses.length > 0 ? (
          <SelectField
            label="Course"
            optional
            name="courseId"
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            hint={
              course
                ? `${course.summary} This adds the course${course.lessons > 0 ? ` and its ${plural(course.lessons, "lesson")}, in order,` : ""} to the class materials.`
                : "The course and its lessons are added to the class materials, in order."
            }
            error={getFieldError(state, "courseId")}
            className="max-w-lg"
          >
            <NativeSelectOption value="">No course</NativeSelectOption>
            {courses.map((item) => (
              <NativeSelectOption key={item.id} value={item.id}>
                {item.title} ({plural(item.lessons, "lesson")})
              </NativeSelectOption>
            ))}
          </SelectField>
        ) : (
          <p className="text-sm text-muted-foreground">No courses are published yet. You can add one from Materials once there are.</p>
        )}
      </FormCard>
      <FormMessage result={state && !state.ok ? state : null} />
      <div className="flex flex-wrap items-center gap-3">
        <BusyButton type="submit" size="lg" busy={pending} busyLabel="Creating…">
          Create draft class
        </BusyButton>
        <Button asChild variant="ghost" size="lg">
          <Link href="/admin/classes">Cancel</Link>
        </Button>
        <p className="text-sm text-muted-foreground">Only its teachers can see a draft.</p>
      </div>
    </form>
  );
}

export function ClassSettingsForm({ classId, klass, readOnly }: { classId: string; klass: ClassDetails; readOnly: boolean }) {
  const { state, pending, formProps } = useActionForm<SavedState>(updateClassAction, null);
  useSaved(state);
  return (
    <form {...formProps} noValidate>
      <input type="hidden" name="classId" value={classId} />
      <fieldset disabled={readOnly} className="grid min-w-0 gap-5 disabled:opacity-70">
        <legend className="sr-only">Class details</legend>
        <ClassFields klass={klass} state={state} />
        <FormMessage result={state && !state.ok ? state : null} />
        {!readOnly && (
          <BusyButton type="submit" size="lg" busy={pending} busyLabel="Saving…" className="w-fit">
            Save details
          </BusyButton>
        )}
      </fieldset>
    </form>
  );
}
