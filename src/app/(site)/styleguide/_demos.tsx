"use client";

/* Client demos for the dev-only /styleguide page. Not for app use. */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppTopbar } from "@/components/app/app-topbar";
import { AvatarPicker } from "@/components/shared/avatar-picker";
import { celebrate, type CelebrationKind } from "@/components/shared/celebrate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { ActionResult } from "@/lib/actions";
import type { SessionUser } from "@/lib/auth/types";
import type { NotificationItem } from "@/lib/notifications";
import { GameShell } from "@/modules/arcade/components/game-shell";
import type { GameProps } from "@/modules/arcade/types";
import { APP_NAV } from "@/modules/registry";
import type { ShellStats } from "@/components/app/app-shell";

export function CelebrateDemo() {
  const kinds: CelebrationKind[] = ["burst", "stars", "cannons", "rain"];
  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map((k) => (
        <Button key={k} variant="outline" size="sm" onClick={() => void celebrate(k)}>
          celebrate(&quot;{k}&quot;)
        </Button>
      ))}
    </div>
  );
}

export function ToastDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={() => toast.success("Saved! Your draft is safe.")}>
        Success toast
      </Button>
      <Button variant="outline" size="sm" onClick={() => toast.error("That didn't work. Please try again.")}>
        Error toast
      </Button>
      <Button variant="outline" size="sm" onClick={() => toast.info("Meeting starts in 10 minutes.")}>
        Info toast
      </Button>
      <Button variant="outline" size="sm" onClick={() => toast.warning("You have 1 draft that isn't submitted.")}>
        Warning toast
      </Button>
    </div>
  );
}

export function ConfirmDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog
        title="Delete this draft?"
        description="This can't be undone. Your feedback from classmates will be removed too."
        confirmLabel="Delete draft"
        destructive
        emoji="cross-mark"
        successMessage="Draft deleted (demo)."
        onConfirm={() => new Promise((resolve) => setTimeout(resolve, 900))}
        trigger={<Button variant="outline">Destructive confirm</Button>}
      />
      <ConfirmDialog
        title="Submit for review?"
        description="A leader will read your post before it appears in the forum."
        confirmLabel="Submit"
        emoji="memo"
        onConfirm={async (): Promise<ActionResult<undefined>> => ({ ok: false, error: "Demo: the server said no." })}
        trigger={<Button variant="outline">Confirm with error</Button>}
      />
    </div>
  );
}

export function FormDemo() {
  const [result, setResult] = useState<ActionResult<undefined> | null>(null);
  async function action(formData: FormData) {
    await new Promise((r) => setTimeout(r, 1200));
    const name = String(formData.get("title") ?? "").trim();
    setResult(name ? { ok: true, data: undefined, message: `Saved “${name}”.` } : { ok: false, error: "Please add a title." });
  }
  return (
    <form action={action} className="grid max-w-md gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="demo-title">Title</Label>
        <Input id="demo-title" name="title" placeholder="My speech on library hours" />
      </div>
      <FormMessage result={result} />
      <div>
        <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
      </div>
    </form>
  );
}

export function AvatarPickerDemo() {
  return <AvatarPicker previewName="Maya R." emojiName={null} colorName={null} />;
}

export function MarkdownEditorDemo() {
  return (
    <MarkdownEditor
      name="body"
      label="Your reply"
      maxLength={600}
      defaultValue={"I loved the point about **public libraries** as civic spaces.\n\n- Could we add a quote from the city council?\n- Maybe end with a call to action?"}
    />
  );
}

export function TopbarDemo({
  user,
  stats,
  notifications,
}: {
  user: SessionUser;
  stats: ShellStats;
  notifications: NotificationItem[];
}) {
  return (
    <SidebarProvider className="min-h-0">
      <div className="w-full overflow-hidden rounded-xl bg-background ring-1 ring-foreground/10">
        <AppTopbar
          user={user}
          stats={stats}
          notifications={notifications}
          unreadCount={notifications.filter((n) => !n.readAt).length}
          navItems={APP_NAV}
        />
        <div className="px-6 py-8 text-sm text-muted-foreground">Page content scrolls under the glass topbar.</div>
      </div>
    </SidebarProvider>
  );
}

/** Tiny demo game implementing the GameProps contract: tap the sun before time runs out. */
function TapTheSun({ onGameOver, onScoreChange, resetSignal, paused }: GameProps) {
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(10);
  const [round, setRound] = useState(resetSignal);

  if (round !== resetSignal) {
    setRound(resetSignal);
    setScore(0);
    setTimeLeft(10);
  }

  useEffect(() => {
    if (paused || timeLeft <= 0) return;
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [paused, timeLeft]);

  useEffect(() => {
    if (timeLeft === 0) onGameOver({ score, meta: { durationMs: 10_000 } });
  }, [timeLeft, score, onGameOver]);

  return (
    <div className="grid min-h-64 place-items-center gap-4 rounded-xl bg-sun-soft/60 p-6 text-center">
      <p className="text-sm font-medium text-muted-foreground" aria-hidden>
        {timeLeft}s left
      </p>
      <button
        type="button"
        disabled={paused || timeLeft <= 0}
        onClick={() => {
          setScore((s) => s + 10);
          onScoreChange?.(score + 10);
        }}
        className="grid size-28 place-items-center rounded-full bg-card shadow-md ring-1 ring-foreground/10 transition-transform active:scale-95 disabled:opacity-60"
        aria-label="Tap the sun for 10 points"
      >
        <Emoji name="sun" size={72} decorative />
      </button>
    </div>
  );
}

export function GameShellDemo() {
  return <GameShell gameId="2048" component={TapTheSun} submit={false} initialBest={120} autoFocusStart={false} />;
}
