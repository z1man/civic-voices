import { ArrowRight } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { clubDayKey, formatClub } from "@/lib/time";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { ASSIGNMENT_KIND_META } from "../../constants";
import type { ClassTodo, ReturnedWork } from "../queries";
import { dueText } from "../../service";
import { resultLabel } from "../service";
import { DOT } from "./bits";
import { WorkStatePill } from "./pills";

/** "Due tomorrow at 5:00 PM", louder on the day itself and once it has passed. */
export function DueText({ dueAt, now, missing = false }: { dueAt: Date | null; now: Date; missing?: boolean }) {
  if (!dueAt) return <span>No due date</span>;
  const today = clubDayKey(dueAt) === clubDayKey(now);
  return <span className={cn(missing ? "font-medium text-coral-ink" : today && "font-medium text-foreground")}>{dueText(dueAt, now).replace(/ (?=[AP]M$)/, "\u00A0")}</span>;
}

/** Work the student can still do, as links to it. `showClass` names the class (lists across classes). */
export function TodoList({ todos, now, showClass = false, label = "To do" }: { todos: ClassTodo[]; now: Date; showClass?: boolean; label?: string }) {
  return (
    <DataList aria-label={label}>
      {todos.map((todo) => (
        <DataListItem
          key={todo.id}
          href={todo.href}
          emoji={ASSIGNMENT_KIND_META[todo.kind].emoji}
          tone={ASSIGNMENT_KIND_META[todo.kind].tone}
          title={todo.title}
          description={
            <>
              <DueText dueAt={todo.dueAt} now={now} missing={todo.state === "missing"} />
              {showClass ? `${DOT}${todo.class.title}` : todo.points && `${DOT}${plural(todo.points, "point")}`}
            </>
          }
          trailing={todo.state !== "todo" ? <WorkStatePill state={todo.state} /> : undefined}
        />
      ))}
    </DataList>
  );
}

/** Work that came back from the teacher lately, with the score. */
export function ReturnedList({ items, showClass = false }: { items: ReturnedWork[]; showClass?: boolean }) {
  return (
    <DataList aria-label="Returned work">
      {items.map((item) => (
        <DataListItem
          key={item.id}
          href={item.href}
          emoji={ASSIGNMENT_KIND_META[item.kind].emoji}
          tone={ASSIGNMENT_KIND_META[item.kind].tone}
          title={item.title}
          description={[`Returned ${formatClub(item.returnedAt, "EEE, MMM d")}`, showClass && item.class.title].filter(Boolean).join(DOT)}
          trailing={
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap tabular-nums">
              {resultLabel(item.score, item.points)}
              <ArrowRight aria-hidden className="size-4 text-muted-foreground" />
            </span>
          }
        />
      ))}
    </DataList>
  );
}
