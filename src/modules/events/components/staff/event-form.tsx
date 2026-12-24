"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleDashed, Clock3, MapPin, RotateCw, Send, Users } from "lucide-react";
import { DateTile } from "@/components/shared/date-tile";
import { Emoji } from "@/components/shared/emoji";
import { getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { UnsavedGuard } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useServerAction } from "@/hooks/use-server-action";
import { daysBetween, isDateKey, isTimeOfDay } from "@/lib/dates";
import { getEmoji } from "@/lib/emoji";
import { plural } from "@/lib/text";
import { tone as toneClasses, TONE_LABELS, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { createEventAction, updateEventAction } from "../../actions";
import {
  EVENT_AUDIENCE_META,
  EVENT_AUDIENCES,
  EVENT_EMOJIS,
  EVENT_KIND_META,
  EVENT_KINDS,
  EVENT_LIMITS as L,
  EVENT_TONES,
  type EventKind,
  type EventStatus,
} from "../../constants";
import { eventWhen, momentLabel, placeLabel, publishProblems, scheduleInstants, staffHref } from "../../service";
import type { UpdateResult } from "../../staff-mutations";
import type { EventFormValues } from "../../validation";
import { AudiencePill, KindPill } from "../pills";
import { PublishDialog } from "./event-actions";
import { BusyButton, CheckField, EditorContext, LabelledField, SaveBar, SaveStatus, StaffCard, TextareaField, TextField, useFocusInvalid } from "./form";

export type EventFormProps = {
  initial: EventFormValues;
  /** The saved event; leave out for a new one. */
  event?: { id: string; version: number; status: EventStatus; over: boolean; registered: number; helperRoles: number };
  /** The member's idea this new event starts from. */
  ideaId?: string;
  canPublishPublicly: boolean;
  /** Today in club time ("2027-01-23"). */
  today: string;
  /** More panels for the side column. */
  children?: React.ReactNode;
};

const same = (a: EventFormValues, b: EventFormValues) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Everything about an event in one form, with a live preview and what's missing before it can go live. The version
 * the editor opened is kept here and only moves on with this editor's own saves, so another organizer's changes are
 * never overwritten: the server refuses, and the editor offers to load the latest version.
 */
export function EventForm({ initial, event, ideaId, canPublishPublicly, today, children }: EventFormProps) {
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const reloading = useRef(false);
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  // What the last save sent: a field's error goes away once its value changes.
  const [tried, setTried] = useState<EventFormValues | null>(null);
  const [version, setVersion] = useState(event?.version ?? 0);
  const [severalDays, setSeveralDays] = useState(initial.endDate !== initial.date);
  const [opening, setOpening] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [signUpsClosed, setSignUpsClosed] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  // What the last save did ("3 people were told."). Shown in the bar: a toast would cover its buttons.
  const [note, setNote] = useState<string | null>(null);
  const create = useServerAction<{ id: string }>();
  const update = useServerAction<UpdateResult>();
  const result = event ? update.result : create.result;
  const pending = create.pending || update.pending || opening;
  useFocusInvalid(result, form);

  const dirty = !same(values, saved);
  const draft = !event || event.status === "draft";
  const conflict = getFieldError(result, "version") === "conflict";
  const error = (field: keyof EventFormValues) => (tried && values[field] !== tried[field] ? undefined : getFieldError(result, field));

  function change(patch: Partial<EventFormValues>) {
    setMissing([]);
    setValues((current) => {
      const next = { ...current, ...patch };
      if (patch.date !== undefined && !severalDays) next.endDate = patch.date;
      // A closing time only makes sense with a date; 8 PM is a friendly default for families.
      if (patch.closesDate !== undefined) next.closesTime = patch.closesDate ? current.closesTime || "20:00" : "";
      return next;
    });
  }

  /** A new kind brings its look along, unless the organizer picked another one. */
  function changeKind(kind: EventKind) {
    const before = EVENT_KIND_META[values.kind];
    const after = EVENT_KIND_META[kind];
    change({ kind, ...(values.emoji === before.emoji ? { emoji: after.emoji } : {}), ...(values.tone === before.tone ? { tone: after.tone } : {}) });
  }

  function save(then?: () => void) {
    if (pending || conflict) return;
    const sent = values;
    setTried(sent);
    if (!event) {
      create.run(() => createEventAction({ ...sent, ideaId }), {
        toastError: false,
        toastSuccess: false,
        onSuccess: (data) => {
          setSaved(sent);
          setOpening(true);
          router.push(staffHref(data.id));
        },
      });
      return;
    }
    update.run(() => updateEventAction({ ...sent, eventId: event.id, version }), {
      toastError: false,
      toastSuccess: false,
      onSuccess: (data, message) => {
        setSaved(sent);
        setNote(message ?? null);
        setVersion(data.version);
        then?.();
      },
    });
  }

  function startPublishing() {
    const problems = publishProblems({ ...values, hasRoom: values.onlineUrl.trim() !== "" });
    const closes = scheduleOf(values)?.registrationClosesAt;
    setSignUpsClosed(!!closes && closes.getTime() <= Date.now());
    setMissing(problems);
    if (problems.length > 0) {
      document.getElementById(values.summary.trim().length < L.summaryMin ? `${id}-summary` : `${id}-location`)?.focus();
    } else if (dirty) {
      save(() => setPublishing(true));
    } else {
      setPublishing(true);
    }
  }

  function loadLatest() {
    reloading.current = true;
    window.location.reload();
  }

  const movesPeople =
    event?.status === "published" &&
    !event.over &&
    (["date", "startTime", "endDate", "endTime", "location"].some((key) => values[key as keyof EventFormValues] !== saved[key as keyof EventFormValues]) ||
      !!values.onlineUrl.trim() !== !!saved.onlineUrl.trim());
  const mayPublish = values.audience === "members" || canPublishPublicly;
  // Stays until the next save, until the highlighted fields are changed, or until the edits that caused it are undone.
  const fieldErrors = result && !result.ok ? result.fieldErrors : undefined;
  const unresolved = !fieldErrors || Object.keys(fieldErrors).some((field) => error(field as keyof EventFormValues));
  const failure = result && !result.ok && unresolved && (dirty || !event) ? result.error : null;

  return (
    <div
      onKeyDown={(keyboard) => {
        if ((keyboard.ctrlKey || keyboard.metaKey) && !keyboard.altKey && !keyboard.shiftKey && keyboard.key.toLowerCase() === "s") {
          keyboard.preventDefault();
          save();
        }
      }}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <form
          id={`${id}-form`}
          ref={form}
          noValidate
          autoComplete="off"
          onSubmit={(submit) => {
            submit.preventDefault();
            save();
          }}
          className="grid min-w-0 gap-5"
        >
          <StaffCard title="About the event">
            <TextField
              label="Title"
              value={values.title}
              onChange={(input) => change({ title: input.target.value })}
              maxLength={L.title}
              required
              placeholder="e.g. Two-Minute Stories: a storytelling workshop"
              error={error("title")}
              className="h-11 text-base font-medium"
            />
            <LabelledField label="Kind of event" error={error("kind")} fieldClassName="sm:max-w-xs">
              {(control) => (
                <NativeSelect {...control} className="w-full" value={values.kind} onChange={(input) => changeKind(input.target.value as EventKind)}>
                  {EVENT_KINDS.map((kind) => (
                    <NativeSelectOption key={kind} value={kind}>
                      {kind === "other" ? "Something else" : EVENT_KIND_META[kind].label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </LabelledField>
            <TextareaField
              id={`${id}-summary`}
              label="Summary"
              value={values.summary}
              onChange={(input) => change({ summary: input.target.value })}
              rows={2}
              maxLength={L.summary}
              placeholder="What people will do, in one sentence."
              hint={
                <span className="flex justify-between gap-3">
                  <span>Shown in lists and under the title.</span>
                  <span className="tabular-nums">
                    {values.summary.length}/{L.summary}
                  </span>
                </span>
              }
              error={error("summary") ?? missing.find((problem) => problem.includes("summary"))}
            />
            <MarkdownEditor
              name="description"
              label="What to expect"
              value={values.description}
              onValueChange={(description) => change({ description })}
              rows={8}
              maxLength={L.description}
              placeholder={"What we'll do\n\nWhat to bring\n\nWho it's for"}
              helperText="The plan, what to bring, and who it's for. Optional, but people sign up more easily when they know what to expect."
              error={error("description")}
            />
          </StaffCard>

          <StaffCard title="Date and time" description="All times are Pacific time.">
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField
                label={severalDays ? "First day" : "Date"}
                type="date"
                value={values.date}
                onChange={(input) => change({ date: input.target.value })}
                required
                error={error("date")}
              />
              <TextField
                label="Starts"
                type="time"
                step={300}
                value={values.startTime}
                onChange={(input) => change({ startTime: input.target.value })}
                required
                error={error("startTime")}
              />
              <TextField
                label="Ends"
                type="time"
                step={300}
                value={values.endTime}
                onChange={(input) => change({ endTime: input.target.value })}
                required
                error={error("endTime")}
              />
            </div>
            <CheckField
              label="It runs over several days"
              checked={severalDays}
              onCheckedChange={(checked) => {
                setSeveralDays(checked === true);
                change({ endDate: values.date });
              }}
            />
            {severalDays && (
              <TextField
                label="Last day"
                type="date"
                min={values.date || undefined}
                value={values.endDate}
                onChange={(input) => change({ endDate: input.target.value })}
                error={error("endDate")}
                fieldClassName="sm:max-w-xs"
              />
            )}
            {isDateKey(values.date) && values.date < today && (
              <p className="rounded-lg bg-sun-soft px-3.5 py-3 text-sm text-sun-ink ring-1 ring-sun/40 ring-inset">
                This date has passed. That&apos;s fine for keeping a record of an event that already happened: members see it under past events, and nobody gets a notification.
              </p>
            )}
          </StaffCard>

          <StaffCard title="Place">
            <div className="grid gap-5 md:grid-cols-2">
              <TextField
                id={`${id}-location`}
                label="Where"
                value={values.location}
                onChange={(input) => change({ location: input.target.value })}
                maxLength={L.location}
                placeholder="e.g. School library"
                hint="Members always see the place."
                error={error("location") ?? missing.find((problem) => problem.includes("place"))}
              />
              <TextField
                label="Online room"
                optional
                type="text"
                inputMode="url"
                spellCheck={false}
                value={values.onlineUrl}
                onChange={(input) => change({ onlineUrl: input.target.value })}
                maxLength={L.url}
                placeholder="https://"
                hint="A meeting link the school has approved. Only people with a spot see it, from 15 minutes before the start until the end."
                error={error("onlineUrl")}
              />
            </div>
          </StaffCard>

          <StaffCard title="Who can see it">
            <fieldset>
              <legend className="sr-only">Who can see the event</legend>
              <div className="grid gap-2 md:grid-cols-2">
                {EVENT_AUDIENCES.map((audience) => {
                  const locked = audience === "public" && !canPublishPublicly && saved.audience !== "public";
                  return (
                    <label
                      key={audience}
                      className={cn(
                        "relative flex gap-3 rounded-lg p-3.5 ring-1 ring-foreground/10 transition-colors",
                        "has-[:checked]:bg-primary/6 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                        locked ? "opacity-60" : "cursor-pointer hover:bg-muted/60",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${id}-audience`}
                        value={audience}
                        checked={values.audience === audience}
                        onChange={() => change({ audience })}
                        disabled={locked}
                        className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
                      />
                      <span className="grid content-start gap-0.5">
                        <span className="text-sm leading-snug font-medium">{EVENT_AUDIENCE_META[audience].label}</span>
                        <span className="text-xs leading-relaxed text-muted-foreground">
                          {locked ? "Only the advisor can make an event public. Save it for members, then ask the advisor to switch it." : EVENT_AUDIENCE_META[audience].hint}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {values.audience === "public" && (
              <>
                <CheckField
                  label="Show the place on the public page"
                  hint={
                    values.location.trim()
                      ? "Otherwise visitors read “Location shared with members”."
                      : "Add a place first. Visitors read “Location shared with members” until then."
                  }
                  checked={values.locationPublic && values.location.trim() !== ""}
                  onCheckedChange={(checked) => change({ locationPublic: checked === true })}
                  disabled={values.location.trim() === ""}
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Anyone on the internet can read the title, summary, description, and note for families. Keep names, phone numbers, and room links out of them. Who signed up is never
                  public.
                </p>
              </>
            )}
          </StaffCard>

          <StaffCard title="Sign-ups">
            <TextField
              label="Spots"
              optional
              type="number"
              inputMode="numeric"
              min={Math.max(1, event?.registered ?? 1)}
              max={L.capacity}
              value={values.capacity}
              onChange={(input) => change({ capacity: input.target.value })}
              placeholder="No limit"
              hint={
                event && event.registered > 0
                  ? `${plural(event.registered, "person has", "people have")} a spot, so the limit can't be lower than ${event.registered}.`
                  : "Leave it empty if there's room for everyone."
              }
              error={error("capacity")}
              fieldClassName="sm:max-w-xs"
            />
            <CheckField
              label="Keep a waitlist when it's full"
              hint="When someone cancels, the first person waiting gets the spot and a notification."
              checked={values.waitlist}
              onCheckedChange={(checked) => change({ waitlist: checked === true })}
              disabled={values.capacity.trim() === ""}
            />
            <div className="grid gap-5 sm:max-w-md sm:grid-cols-2">
              <TextField
                label="Sign-ups close"
                optional
                type="date"
                max={values.date || undefined}
                value={values.closesDate}
                onChange={(input) => change({ closesDate: input.target.value })}
                hint={closesHint(values)}
                error={error("closesDate")}
              />
              <TextField
                label="At"
                type="time"
                step={300}
                value={values.closesTime}
                onChange={(input) => change({ closesTime: input.target.value })}
                disabled={!values.closesDate}
                error={error("closesTime")}
              />
            </div>
          </StaffCard>

          <StaffCard title="For families">
            <TextareaField
              label="Note for families"
              optional
              value={values.familyNote}
              onChange={(input) => change({ familyNote: input.target.value })}
              rows={3}
              maxLength={L.familyNote}
              placeholder="e.g. Doors open ten minutes early. Please plan a ride home for noon."
              hint="A permission slip, what to bring, when to pick up. It has its own box on the event page."
              error={error("familyNote")}
            />
          </StaffCard>

          <StaffCard title="Look" description="How the event stands out in lists. It follows the kind of event until you pick something else.">
            <LookPicker emoji={values.emoji} tone={values.tone} onChange={change} />
          </StaffCard>
        </form>

        <aside aria-label="Preview and status" className="grid min-w-0 gap-5 lg:sticky lg:top-20">
          <EventPreview values={values} />
          {event && draft && (
            <StaffCard title="Before you publish">
              <Checklist values={values} helpersHref={staffHref(event.id, "helpers")} helperRoles={event.helperRoles} mayPublish={mayPublish} />
            </StaffCard>
          )}
          <EditorContext value={{ version, dirty }}>{children}</EditorContext>
        </aside>
      </div>

      <SaveBar
        status={
          movesPeople && dirty && !pending ? (
            <>
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-sun" />
              Saving tells everyone who signed up about the new time or place.
            </>
          ) : (
            <SaveStatus
              pending={pending}
              dirty={dirty}
              saved={!!event}
              clean={!event ? "Only organizers can see a draft." : draft ? "Draft saved. Only organizers can see it." : (note ?? "All changes saved")}
            />
          )
        }
        error={missing[0] ?? failure}
      >
        {conflict ? (
          <Button type="button" size="lg" variant="outline" onClick={loadLatest}>
            <RotateCw aria-hidden data-icon="inline-start" />
            Load the latest version
          </Button>
        ) : (
          <>
            {!event && (
              <Button asChild variant="ghost" size="lg">
                <Link href="/admin/events">Cancel</Link>
              </Button>
            )}
            <BusyButton
              type="submit"
              form={`${id}-form`}
              size="lg"
              variant={event && draft && mayPublish ? "outline" : "default"}
              busy={pending}
              busyLabel={opening ? "Opening…" : "Saving…"}
              disabled={!!event && !dirty}
            >
              {draft ? "Save draft" : "Save changes"}
            </BusyButton>
            {event && draft && mayPublish && (
              <Button type="button" size="lg" disabled={pending} onClick={startPublishing}>
                <Send aria-hidden data-icon="inline-start" />
                Publish
              </Button>
            )}
          </>
        )}
      </SaveBar>
      {event && draft && (
        <PublishDialog
          open={publishing}
          onOpenChange={setPublishing}
          eventId={event.id}
          version={version}
          title={saved.title}
          audience={saved.audience}
          over={event.over}
          signUpsClosed={signUpsClosed}
          onLoadLatest={loadLatest}
        />
      )}
      <UnsavedGuard dirty={dirty} off={reloading} />
    </div>
  );
}

/** "That's 2 days before the event." Makes a closing date that no longer fits easy to spot after a change of plans. */
function closesHint(values: EventFormValues): string {
  if (!values.closesDate) return "Leave it empty to close when the event starts.";
  if (!isDateKey(values.closesDate) || !isDateKey(values.date)) return "Pick the date of the event, too.";
  const days = daysBetween(values.closesDate, values.date);
  if (days < 0) return "That's after the event.";
  return days === 0 ? "On the day of the event." : `${plural(days, "day")} before the event.`;
}

function scheduleOf(values: EventFormValues) {
  const complete = isDateKey(values.date) && isDateKey(values.endDate || values.date) && isTimeOfDay(values.startTime) && isTimeOfDay(values.endTime);
  if (!complete) return null;
  const closes = isDateKey(values.closesDate) && isTimeOfDay(values.closesTime);
  return scheduleInstants({ ...values, endDate: values.endDate || values.date, ...(closes ? {} : { closesDate: "", closesTime: "" }) });
}

/** What members will see in the list, while typing. */
function EventPreview({ values }: { values: EventFormValues }) {
  const schedule = scheduleOf(values);
  const place = { location: values.location.trim(), hasRoom: values.onlineUrl.trim() !== "" };
  const spots = Number(values.capacity);
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h2 id={heading} className="mb-2.5 font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        Preview
      </h2>
      <div className="overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/8">
        <div className={cn("relative flex items-start justify-between p-4", toneClasses(values.tone).softBg)}>
          <span aria-hidden className="pattern-dots pattern-fade absolute inset-0 opacity-60" />
          {schedule ? (
            <DateTile date={schedule.startsAt} size="sm" tone={values.tone} />
          ) : (
            <span className="grid h-[4.5rem] w-12 place-items-center rounded-xl border border-dashed border-foreground/25 text-center text-[0.625rem] leading-tight font-medium text-muted-foreground">
              Pick a date
            </span>
          )}
          <Emoji name={values.emoji} size={56} decorative className="relative -rotate-6" />
        </div>
        <div className="grid gap-2.5 p-4">
          <div className="flex flex-wrap gap-1.5">
            <KindPill kind={values.kind} tone={values.tone} />
            <AudiencePill audience={values.audience} />
          </div>
          <p className={cn("font-display text-lg leading-snug font-semibold break-words", !values.title.trim() && "text-muted-foreground")}>
            {values.title.trim() || "Title of the event"}
          </p>
          {values.summary.trim() && <p className="text-sm break-words text-muted-foreground">{values.summary}</p>}
          <ul className="grid gap-1.5 text-sm">
            <li className="flex items-start gap-2">
              <Clock3 aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {schedule ? eventWhen(schedule) : "Date and time"}
            </li>
            <li className="flex items-start gap-2">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">{placeLabel(place)}</span>
            </li>
            <li className="flex items-start gap-2">
              <Users aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                {spots > 0 ? plural(spots, "spot") : "Room for everyone"}
                {schedule?.registrationClosesAt && `, sign up by ${momentLabel(schedule.registrationClosesAt)}`}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function Checklist({ values, helpersHref, helperRoles, mayPublish }: { values: EventFormValues; helpersHref: string; helperRoles: number; mayPublish: boolean }) {
  const place = values.location.trim() !== "" || values.onlineUrl.trim() !== "";
  const items: { done: boolean; optional?: boolean; label: React.ReactNode }[] = [
    { done: values.title.trim() !== "" && scheduleOf(values) !== null, label: "Title, date, and time" },
    { done: values.summary.trim().length >= L.summaryMin, label: "A one-sentence summary" },
    { done: place, label: "A place or an online room" },
    { done: values.description.trim() !== "", optional: true, label: "What to expect" },
    {
      done: helperRoles > 0,
      optional: true,
      label: (
        <Link href={helpersHref} className="font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
          Helper roles
        </Link>
      ),
    },
  ];
  return (
    <>
      <ul className="grid gap-2.5 text-sm">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2.5">
            {item.done ? <CircleCheck aria-hidden className="mt-px size-4.5 shrink-0 text-leaf-ink" /> : <CircleDashed aria-hidden className="mt-px size-4.5 shrink-0 text-muted-foreground" />}
            <span>
              {item.label}
              {item.optional && <span className="text-muted-foreground"> (optional)</span>}
              <span className="sr-only">{item.done ? ", done" : ", not yet"}</span>
            </span>
          </li>
        ))}
      </ul>
      {!mayPublish && (
        <p className="rounded-lg bg-sky-soft px-3.5 py-3 text-sm text-sky-ink">This event is set to public, so the advisor publishes it. Ask them to take a look when it&apos;s ready.</p>
      )}
    </>
  );
}

const emojiLabel = (name: string) => getEmoji(name)?.label ?? name.replace(/-/g, " ");

function LookPicker({ emoji, tone, onChange }: { emoji: string; tone: Tone; onChange: (patch: { emoji?: string; tone?: Tone }) => void }) {
  const id = useId();
  const option =
    "relative grid cursor-pointer place-items-center ring-1 ring-foreground/10 transition-colors hover:bg-muted has-[:checked]:bg-primary/8 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/60";
  return (
    <div className="grid gap-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Picture</legend>
        <div className="flex flex-wrap gap-2">
          {EVENT_EMOJIS.map((name) => (
            <label key={name} title={emojiLabel(name)} className={cn(option, "size-11 rounded-xl")}>
              <input type="radio" name={`${id}-emoji`} value={name} checked={emoji === name} onChange={() => onChange({ emoji: name })} className="sr-only" />
              <Emoji name={name} size={28} decorative />
              <span className="sr-only">{emojiLabel(name)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Color</legend>
        <div className="flex flex-wrap gap-2">
          {EVENT_TONES.map((name) => (
            <label key={name} title={TONE_LABELS[name]} className={cn(option, "size-10 rounded-full")}>
              <input type="radio" name={`${id}-tone`} value={name} checked={tone === name} onChange={() => onChange({ tone: name })} className="sr-only" />
              <span aria-hidden className={cn("size-6 rounded-full", toneClasses(name).fill)} />
              <span className="sr-only">{TONE_LABELS[name]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
