"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { CLASS_LIMITS, MATERIAL_KINDS, MATERIAL_META, type LibraryKind, type MaterialKind } from "../../constants";
import { createMaterialAction, deleteMaterialAction, moveMaterialAction, updateMaterialAction, type CreatedState, type SavedState } from "../actions";
import type { LibraryOption, SessionOption } from "../queries";
import { SessionSelect } from "./assignment-forms";
import { BusyButton, CheckField, FormCard, SelectField, TextareaField, TextField, useSaved } from "./form";

const HINTS: Record<MaterialKind, string> = {
  page: "Write it here",
  link: "Another website",
  course: "A self-paced course",
  lesson: "One lesson",
  quiz: "A practice quiz",
  resource: "From the library",
};

const PICK: Record<LibraryKind, { label: string; empty: string }> = {
  course: { label: "Course", empty: "No courses are published yet." },
  lesson: { label: "Lesson", empty: "No lessons are published yet." },
  quiz: { label: "Quiz", empty: "No quizzes are published yet." },
  resource: { label: "Library resource", empty: "The library is empty." },
};

const failure = (state: CreatedState | SavedState) => (state && !state.ok ? state : null);

/** Options under their heading (a lesson's course, a resource's topic), in the order they come. */
function Options({ items }: { items: LibraryOption[] }) {
  const groups = [...new Set(items.map((item) => item.group))];
  const option = (item: LibraryOption) => (
    <NativeSelectOption key={item.id} value={item.id} disabled={item.added}>
      {item.title}
      {item.added ? " (already added)" : ""}
    </NativeSelectOption>
  );
  return groups.map((group) =>
    group === null ? (
      items.filter((item) => item.group === null).map(option)
    ) : (
      <NativeSelectOptGroup key={group} label={group}>
        {items.filter((item) => item.group === group).map(option)}
      </NativeSelectOptGroup>
    ),
  );
}

function LibraryFields({ kind, items, lessons, state }: { kind: LibraryKind; items: LibraryOption[]; lessons: LibraryOption[]; state: CreatedState }) {
  const [picked, setPicked] = useState("");
  const item = items.find((option) => option.id === picked);
  const inside = kind === "course" && item ? lessons.filter((lesson) => lesson.group === item.title) : [];
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{PICK[kind].empty}</p>;
  return (
    <>
      <SelectField
        label={PICK[kind].label}
        name="itemId"
        required
        value={picked}
        onChange={(event) => setPicked(event.target.value)}
        hint={item?.description ?? "Only published items are listed."}
        error={getFieldError(state, "itemId")}
      >
        <NativeSelectOption value="">Choose one</NativeSelectOption>
        <Options items={items} />
      </SelectField>
      {kind === "course" && inside.length > 0 && (
        <CheckField name="withLessons" defaultChecked label={`Add its ${plural(inside.length, "lesson")} too`} hint="Each lesson becomes its own material, in order. Lessons the class already has are skipped." />
      )}
      <TextField
        key={picked}
        label="Title in this class"
        optional
        name="title"
        maxLength={CLASS_LIMITS.materialTitle}
        placeholder={item?.title}
        hint="Empty means its own title."
        error={getFieldError(state, "title")}
      />
    </>
  );
}

/** Add a handout, a link, or something from the site. */
export function NewMaterialForm({
  classId,
  sessions,
  sessionId,
  library,
}: {
  classId: string;
  sessions: SessionOption[];
  sessionId: string | null;
  library: Record<LibraryKind, LibraryOption[]>;
}) {
  const router = useRouter();
  const back = `/admin/classes/${classId}/materials`;
  const [kind, setKind] = useState<MaterialKind>("page");
  const { state, pending, formProps } = useActionForm<CreatedState>(createMaterialAction, null);
  const done = useCallback(() => router.push(back), [router, back]);
  useSaved(state, done);
  const error = (field: string) => getFieldError(state, field);
  return (
    <form {...formProps} noValidate className="grid max-w-3xl gap-5">
      <input type="hidden" name="classId" value={classId} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What do you want to add?</legend>
        <div className="grid grid-cols-2 gap-2 @xl:grid-cols-3">
          {MATERIAL_KINDS.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-3 rounded-lg bg-card px-3 py-2.5 ring-1 ring-foreground/10 transition-colors hover:bg-muted/60 has-[:checked]:bg-[color-mix(in_oklab,var(--primary)_7%,var(--card))] has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
            >
              <input type="radio" name="kind" value={option} checked={kind === option} onChange={() => setKind(option)} className="sr-only" />
              <Emoji name={MATERIAL_META[option].emoji} size={26} decorative />
              <span className="grid min-w-0">
                <span className="text-sm leading-snug font-medium">{MATERIAL_META[option].label}</span>
                <span className="text-xs text-muted-foreground">{HINTS[option]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <FormCard title={MATERIAL_META[kind].label} level="h3">
        {kind === "page" || kind === "link" ? (
          <>
            <TextField
              label="Title"
              name="title"
              required
              maxLength={CLASS_LIMITS.materialTitle}
              placeholder={kind === "page" ? "e.g. Speech outline" : "e.g. Famous speeches archive"}
              error={error("title")}
            />
            {kind === "page" ? (
              <MarkdownEditor name="body" label="Handout" rows={12} maxLength={CLASS_LIMITS.materialBody} placeholder="Write the handout" helperText="Students read it on its own page, and can print it." error={error("body")} />
            ) : (
              <TextField
                label="Web address"
                name="url"
                required
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                maxLength={CLASS_LIMITS.url}
                placeholder="https://"
                hint="Check that it opens without signing in, and that it suits grades 6–11. Students see the site's name and it opens in a new tab."
                error={error("url")}
              />
            )}
          </>
        ) : (
          <LibraryFields key={kind} kind={kind} items={library[kind]} lessons={library.lesson} state={state} />
        )}
        <TextareaField
          label="Note for students"
          optional
          name="description"
          rows={2}
          maxLength={CLASS_LIMITS.materialDescription}
          hint={kind === "page" || kind === "link" ? "What it's for, in a sentence." : "Empty means its own description."}
          error={error("description")}
        />
        <SessionSelect sessions={sessions} defaultValue={sessionId} error={error("sessionId")} none="For the whole class" />
      </FormCard>
      <FormMessage result={failure(state)} />
      <div className="flex flex-wrap items-center gap-3">
        <BusyButton type="submit" size="lg" busy={pending} busyLabel="Adding…">
          Add material
        </BusyButton>
        <Button asChild variant="ghost" size="lg">
          <Link href={back}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

export type EditableMaterial = { id: string; kind: MaterialKind; title: string; description: string; url: string | null; body: string; sessionId: string | null };

export function EditMaterialForm({ classId, material, sessions }: { classId: string; material: EditableMaterial; sessions: SessionOption[] }) {
  const router = useRouter();
  const back = `/admin/classes/${classId}/materials`;
  const { state, pending, formProps } = useActionForm<SavedState>(updateMaterialAction, null);
  const done = useCallback(() => router.push(back), [router, back]);
  useSaved(state, done);
  const error = (field: string) => getFieldError(state, field);
  return (
    <form {...formProps} noValidate className="grid max-w-3xl gap-5">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="materialId" value={material.id} />
      <FormCard title={MATERIAL_META[material.kind].label} level="h3">
        <TextField label="Title" name="title" required maxLength={CLASS_LIMITS.materialTitle} defaultValue={material.title} error={error("title")} />
        {material.kind === "page" && <MarkdownEditor name="body" label="Handout" rows={14} maxLength={CLASS_LIMITS.materialBody} defaultValue={material.body} helperText={false} error={error("body")} />}
        {material.kind === "link" && (
          <TextField label="Web address" name="url" required inputMode="url" autoComplete="off" spellCheck={false} maxLength={CLASS_LIMITS.url} defaultValue={material.url ?? ""} error={error("url")} />
        )}
        <TextareaField label="Note for students" optional name="description" rows={2} maxLength={CLASS_LIMITS.materialDescription} defaultValue={material.description} error={error("description")} />
        <SessionSelect sessions={sessions} defaultValue={material.sessionId} error={error("sessionId")} none="For the whole class" />
      </FormCard>
      <FormMessage result={failure(state)} />
      <div className="flex flex-wrap items-center gap-3">
        <BusyButton type="submit" size="lg" busy={pending} busyLabel="Saving…">
          Save material
        </BusyButton>
        <Button asChild variant="ghost" size="lg">
          <Link href={back}>Cancel</Link>
        </Button>
        <DeleteMaterialButton classId={classId} materialId={material.id} title={material.title} kind={material.kind} leave />
      </div>
    </form>
  );
}

function DeleteMaterialButton({ classId, materialId, title, kind, leave = false }: { classId: string; materialId: string; title: string; kind: MaterialKind; leave?: boolean }) {
  const lost = kind === "page" ? "The handout's text is deleted, and links to it stop working. This can't be undone." : "It's only removed from this class; the original stays where it is.";
  return (
    <ConfirmDialog
      destructive
      title={`${kind === "page" ? "Delete" : "Remove"} “${title}”?`}
      description={lost}
      confirmLabel={kind === "page" ? "Delete handout" : "Remove material"}
      onConfirm={() => deleteMaterialAction(classId, materialId, leave)}
      trigger={
        leave ? (
          <Button type="button" variant="ghost" size="lg" className="text-destructive hover:bg-destructive/10 hover:text-destructive @xl:ml-auto">
            <Trash2 aria-hidden data-icon="inline-start" />
            {kind === "page" ? "Delete" : "Remove"}
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`${kind === "page" ? "Delete" : "Remove"} ${title}`} className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
            <Trash2 aria-hidden />
          </Button>
        )
      }
    />
  );
}

export function MaterialRowActions({ classId, material, first, last }: { classId: string; material: { id: string; title: string; kind: MaterialKind }; first: boolean; last: boolean }) {
  const { pending, run } = useServerAction();
  const move = (direction: "up" | "down") => () => run(() => moveMaterialAction(classId, material.id, direction));
  return (
    <div className="flex shrink-0 items-center">
      <Button type="button" variant="ghost" size="icon-sm" disabled={first || pending} onClick={move("up")} aria-label={`Move ${material.title} up`} className="text-muted-foreground">
        <ArrowUp aria-hidden />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" disabled={last || pending} onClick={move("down")} aria-label={`Move ${material.title} down`} className="text-muted-foreground">
        <ArrowDown aria-hidden />
      </Button>
      <Button asChild variant="ghost" size="icon-sm" className="text-muted-foreground">
        <Link href={`/admin/classes/${classId}/materials/${material.id}`} aria-label={`Edit ${material.title}`}>
          <Pencil aria-hidden />
        </Link>
      </Button>
      <DeleteMaterialButton classId={classId} materialId={material.id} title={material.title} kind={material.kind} />
    </div>
  );
}
