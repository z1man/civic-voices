"use client";

import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { tryAction } from "@/lib/actions";
import { setReplyHiddenAction } from "../actions";

/** Admin control to hide a reply from the member (or restore it). */
export function ReplyVisibilityButton({ replyId, hidden, compact = false }: { replyId: string; hidden: boolean; compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  const label = hidden ? "Restore" : "Hide from member";
  return (
    <Button
      type="button"
      variant="ghost"
      size={compact ? "xs" : "sm"}
      disabled={pending}
      aria-busy={pending || undefined}
      className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
      onClick={() =>
        startTransition(async () => {
          const result = await tryAction(setReplyHiddenAction(replyId, !hidden));
          if (result.ok) toast.success(result.message ?? "Saved.");
          else toast.error(result.error);
        })
      }
    >
      {pending ? <Spinner aria-hidden /> : hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
      {label}
    </Button>
  );
}
