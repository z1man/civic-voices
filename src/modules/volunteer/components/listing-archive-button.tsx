"use client";

import { Archive, ArchiveRestore } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { setOpportunityActiveAction } from "../actions";

/** Archive (hide from members) or restore a listing, with a confirmation step. */
export function ListingArchiveButton({ id, title, active, size = "sm" }: { id: string; title: string; active: boolean; size?: "sm" | "default" }) {
  return active ? (
    <ConfirmDialog
      title="Archive this listing?"
      description={`“${title}” disappears from the volunteer page and the log form. Members' existing entries keep their hours. You can restore it any time.`}
      confirmLabel="Archive"
      destructive
      onConfirm={() => setOpportunityActiveAction(id, false)}
      trigger={
        <Button type="button" variant="ghost" size={size} className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
          <Archive aria-hidden data-icon="inline-start" />
          Archive<span className="sr-only"> {title}</span>
        </Button>
      }
    />
  ) : (
    <ConfirmDialog
      title="Restore this listing?"
      description={`“${title}” shows up again on the volunteer page and in the log form.`}
      confirmLabel="Restore"
      onConfirm={() => setOpportunityActiveAction(id, true)}
      trigger={
        <Button type="button" variant="outline" size={size}>
          <ArchiveRestore aria-hidden data-icon="inline-start" />
          Restore<span className="sr-only"> {title}</span>
        </Button>
      }
    />
  );
}
