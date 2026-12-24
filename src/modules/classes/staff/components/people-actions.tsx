"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Search, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import { tryAction } from "@/lib/actions";
import { plural } from "@/lib/text";
import type { ClassMemberRole, EnrollmentMode } from "../../constants";
import { addPersonAction, removePersonAction, searchPeopleAction } from "../actions";
import type { PersonMatch } from "../queries";

const COPY: Record<ClassMemberRole, { button: string; title: string; description: string }> = {
  student: {
    button: "Add a student",
    title: "Add students",
    description: "Search for club members by name or username. They're in the class as soon as you add them.",
  },
  teacher: {
    button: "Add a co-teacher",
    title: "Add a co-teacher",
    description: "Co-teachers can do everything you can: see grades and attendance, grade work, and change the class. Only club leaders and the advisor can teach.",
  },
};

export type AddPersonDialogProps = {
  classId: string;
  role: ClassMemberRole;
  /** Shown above the search, for example when the class is full or still a draft. */
  note?: string;
  full?: boolean;
};

/** Find someone and add them. Stays open, so a whole group can be added in one go. */
export function AddPersonDialog({ classId, role, note, full = false }: AddPersonDialogProps) {
  const inputId = useId();
  const copy = COPY[role];
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<PersonMatch[] | null>(null);
  const [searching, startSearch] = useTransition();
  const { pending, run } = useServerAction();
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef("");

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function reset() {
    window.clearTimeout(timer.current);
    latest.current = "";
    setQuery("");
    setMatches(null);
  }

  function search(value: string) {
    setQuery(value);
    window.clearTimeout(timer.current);
    const needle = value.trim();
    latest.current = needle;
    if (needle.replace(/^@/, "").length < 2) {
      setMatches(null);
      return;
    }
    timer.current = window.setTimeout(() => {
      startSearch(async () => {
        const result = await tryAction(searchPeopleAction(classId, role, needle));
        // A slower answer to an earlier search doesn't replace the current one.
        if (latest.current !== needle) return;
        if (result.ok) setMatches(result.data);
        else toast.error(result.error);
      });
    }, 250);
  }

  function add(person: PersonMatch) {
    run(() => addPersonAction(classId, person.userId, role), {
      onSuccess: () => setMatches((current) => current?.map((match) => (match.userId === person.userId ? { ...match, membership: role } : match)) ?? null),
    });
  }

  return (
    <Dialog onOpenChange={(open) => !open && reset()}>
      <DialogTrigger asChild>
        <Button type="button" variant={role === "student" ? "default" : "outline"}>
          <UserPlus aria-hidden data-icon="inline-start" />
          {copy.button}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle className="font-display text-xl leading-tight font-semibold">{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {note && <p className="rounded-lg bg-muted px-3 py-2 text-sm">{note}</p>}
        <div className="grid gap-2">
          <Label htmlFor={inputId}>Name or username</Label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={inputId}
              type="search"
              value={query}
              onChange={(event) => search(event.target.value)}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. Maya or @maya_r"
              className="h-10 pr-9 pl-9"
            />
            {searching && <Spinner aria-hidden className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground" />}
          </div>
        </div>
        <div className="min-h-40">
          <p aria-live="polite" className="mb-2 text-xs text-muted-foreground">
            {matches === null ? "Type at least two letters." : matches.length === 0 ? `Nobody matches “${query.trim()}”.` : plural(matches.length, "match", "matches")}
          </p>
          {matches && matches.length > 0 && (
            <ul className="divide-y divide-border/70 rounded-lg ring-1 ring-foreground/10">
              {matches.map((person) => (
                <li key={person.userId} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <UserChip user={person} link={false} showRole className="min-w-0" />
                  {person.membership ? (
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">{person.membership === "teacher" ? "Teaches this class" : "In the class"}</span>
                  ) : (
                    <Button type="button" size="sm" variant="outline" disabled={pending || full} onClick={() => add(person)} aria-label={`Add ${person.displayName}`}>
                      Add
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RemoveStudentButton({ classId, userId, name, enrollment }: { classId: string; userId: string; name: string; enrollment: EnrollmentMode }) {
  const comeBack = {
    open: " The class is open, so they could join again on their own.",
    code: " If they still have the class code they could join again; make a new code on the Overview tab if you don't want that.",
    closed: "",
  }[enrollment];
  return (
    <ConfirmDialog
      destructive
      title={`Remove ${name} from the class?`}
      description={`They lose access right away. Their work, grades, and attendance are kept, and come back if they rejoin.${comeBack}`}
      confirmLabel="Remove student"
      onConfirm={() => removePersonAction(classId, userId)}
      trigger={
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${name}`} className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
          <UserMinus aria-hidden />
        </Button>
      }
    />
  );
}

export function RemoveTeacherButton({ classId, userId, name, self, advisor }: { classId: string; userId: string; name: string; self: boolean; advisor: boolean }) {
  return (
    <ConfirmDialog
      destructive
      title={self ? "Stop teaching this class?" : `Remove ${name} as a teacher?`}
      description={
        self
          ? advisor
            ? "You won't be listed as a teacher or hear about turned-in work anymore. As the advisor you can still open the class."
            : "You lose access to its students, work, and grades right away. Another teacher would have to add you again."
          : "They lose access to the students, work, and grades right away. Everything they wrote stays."
      }
      confirmLabel={self ? "Stop teaching" : "Remove teacher"}
      onConfirm={() => removePersonAction(classId, userId)}
      trigger={
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
          {self ? "Stop teaching" : "Remove"}
          {!self && <span className="sr-only"> {name}</span>}
        </Button>
      }
    />
  );
}
