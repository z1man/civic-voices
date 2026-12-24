"use client";

import { Archive, ArchiveRestore, Send } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import type { EnrollmentMode } from "../../constants";
import { setClassStatusAction } from "../actions";

/** Short sentences on their own lines (the dialog's description is one paragraph). */
function Lines({ lines }: { lines: (string | false)[] }) {
  return (
    <span className="grid gap-2 text-left">
      {lines.filter(Boolean).map((line) => (
        <span key={String(line)} className="block">
          {line}
        </span>
      ))}
    </span>
  );
}

const JOINING: Record<EnrollmentMode, string> = {
  open: "Every member can find the class on the Classes page and join.",
  code: "Members can join with the class code.",
  closed: "Nobody can join on their own: only teachers add students.",
};

export function PublishClassButton({ classId, title, students, enrollment }: { classId: string; title: string; students: number; enrollment: EnrollmentMode }) {
  return (
    <ConfirmDialog
      title={`Publish “${title}”?`}
      description={
        <Lines
          lines={[
            "Students can open the class and see its sessions, materials, and published assignments.",
            JOINING[enrollment],
            students > 0 && `The ${plural(students, "student")} you added ${students === 1 ? "gets" : "get"} a notification.`,
            "A published class can't go back to being a draft, but you can archive it.",
          ]}
        />
      }
      confirmLabel="Publish class"
      onConfirm={() => setClassStatusAction(classId, "active")}
      trigger={
        <Button type="button" size="lg">
          <Send aria-hidden data-icon="inline-start" />
          Publish class
        </Button>
      }
    />
  );
}

export function ArchiveClassButton({ classId, title, waiting }: { classId: string; title: string; waiting: number }) {
  return (
    <ConfirmDialog
      title={`Archive “${title}”?`}
      description={
        <Lines
          lines={[
            "Students can still look back at materials, grades, and feedback, but nobody can join, and nothing new can be turned in.",
            waiting > 0
              ? `${plural(waiting, "piece")} of work ${waiting === 1 ? "is" : "are"} still waiting for you. You can grade and return ${waiting === 1 ? "it" : "them"} after archiving.`
              : "You can still grade and return work.",
            "You can reopen the class at any time.",
          ]}
        />
      }
      confirmLabel="Archive class"
      onConfirm={() => setClassStatusAction(classId, "archived")}
      trigger={
        <Button type="button" variant="outline" size="sm">
          <Archive aria-hidden data-icon="inline-start" />
          Archive class
        </Button>
      }
    />
  );
}

export function ReopenClassButton({ classId, title }: { classId: string; title: string }) {
  return (
    <ConfirmDialog
      title={`Reopen “${title}”?`}
      description="Students can turn in work again, members can join the way they could before, and teachers can change everything."
      confirmLabel="Reopen class"
      onConfirm={() => setClassStatusAction(classId, "active")}
      trigger={
        <Button type="button" size="sm">
          <ArchiveRestore aria-hidden data-icon="inline-start" />
          Reopen class
        </Button>
      }
    />
  );
}
