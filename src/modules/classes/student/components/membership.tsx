"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LogIn, LogOut } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import { normalizeShortCode } from "@/lib/codes";
import { cn } from "@/lib/utils";
import { joinOpenClassAction, joinWithCodeAction, leaveClassAction } from "../actions";

const LENGTH = 6;
const JOIN_PATH = "/classes/join";
const clean = (value: string) => normalizeShortCode(value).slice(0, LENGTH);

/** A whole code from the clipboard: the code itself, or the link from the teacher's QR code. */
function readPastedCode(text: string): string | null {
  const code = normalizeShortCode(/[?&]code=([A-Za-z0-9]+)/.exec(text)?.[1] ?? text);
  return code.length === LENGTH ? code : null;
}

export type JoinCodeFormProps = {
  /** The code from the address, and what the server said about it. */
  code?: string;
  error?: string | null;
  /** `box` is one small field for a side panel; `page` has six big ones. */
  variant?: "page" | "box";
};

/** Asks for the class code, then shows the class before anyone joins (`/classes/join?code=`). */
export function JoinCodeForm({ code: tried = "", error, variant = "page" }: JoinCodeFormProps) {
  const id = useId();
  const router = useRouter();
  const [code, setCode] = useState(clean(tried));
  const [pending, startTransition] = useTransition();
  const page = variant === "page";
  // The message is about the code that was sent, so it goes away once the code changes.
  const shownError = error && code === clean(tried) ? error : null;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const input = useRef<HTMLInputElement>(null);
  const refused = page && !pending && Boolean(shownError);

  // The field was disabled while we looked, and a refused code is usually typed again from the start.
  useEffect(() => {
    if (!refused) return;
    input.current?.focus();
    input.current?.select();
  }, [refused]);

  const field = {
    id: `${id}-code`,
    name: "code",
    value: code,
    autoComplete: "off",
    autoCapitalize: "characters",
    disabled: pending,
    "aria-invalid": shownError ? true : undefined,
    "aria-describedby": cn(hintId, shownError && errorId),
  } as const;

  return (
    <form
      action={JOIN_PATH}
      onSubmit={(event) => {
        event.preventDefault();
        if (code.length === LENGTH) startTransition(() => router.push(`${JOIN_PATH}?code=${code}`));
      }}
      onPasteCapture={(event) => {
        const pasted = readPastedCode(event.clipboardData.getData("text/plain"));
        if (!pasted) return;
        event.preventDefault();
        event.stopPropagation();
        setCode(pasted);
      }}
      className={page ? "grid justify-items-center gap-5 text-center" : "grid gap-3"}
    >
      <div className={cn("grid gap-2.5", page && "justify-items-center")}>
        <label htmlFor={field.id} className="text-sm font-semibold">
          Class code
        </label>
        {page ? (
          <InputOTP
            ref={input}
            {...field}
            maxLength={LENGTH}
            onChange={(value) => setCode(clean(value))}
            pasteTransformer={clean}
            pattern="^[A-Za-z0-9]*$"
            inputMode="text"
            autoFocus={!tried}
            containerClassName="justify-center"
          >
            <InputOTPGroup className="gap-1.5 sm:gap-2">
              {Array.from({ length: LENGTH }, (_, index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="size-12 rounded-lg border bg-card font-mono text-2xl font-semibold uppercase shadow-xs first:rounded-lg last:rounded-lg sm:size-14 sm:text-[1.75rem]"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
        ) : (
          <div className="flex gap-2">
            <Input
              {...field}
              onChange={(event) => setCode(clean(event.target.value))}
              placeholder="K7Q2M9"
              spellCheck={false}
              className="h-10 bg-card font-mono text-base tracking-[0.2em] uppercase placeholder:text-muted-foreground/60"
            />
            <ContinueButton pending={pending} ready={code.length === LENGTH} className="h-10" />
          </div>
        )}
        <p id={hintId} className={cn("text-muted-foreground", page ? "max-w-xs text-sm" : "text-xs")}>
          {page ? "Six letters and numbers from your teacher. You'll see the class before you join." : "Six letters and numbers from your teacher."}
        </p>
      </div>
      {shownError && (
        <div id={errorId} className="w-full max-w-md text-left">
          <FormMessage result={{ ok: false, error: shownError }} />
        </div>
      )}
      {page && <ContinueButton pending={pending} ready={code.length === LENGTH} className="h-11 min-w-44" />}
    </form>
  );
}

function ContinueButton({ pending, ready, className }: { pending: boolean; ready: boolean; className?: string }) {
  return (
    <Button type="submit" size="lg" disabled={pending || !ready} aria-busy={pending || undefined} className={className}>
      {pending && <Spinner aria-hidden data-icon="inline-start" />}
      Continue
      {!pending && <ArrowRight aria-hidden data-icon="inline-end" />}
    </Button>
  );
}

/** Joins an open class, or the class behind a code. */
export function JoinClassButton({ classId, code, className }: { classId: string; code?: string; className?: string }) {
  const { pending, result, run } = useServerAction<{ classId: string }>();
  return (
    <div className={cn("grid gap-3", className)}>
      <Button
        type="button"
        size="lg"
        className="h-12 px-6 text-base font-semibold"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() => run(() => (code ? joinWithCodeAction(code) : joinOpenClassAction(classId)), { toastError: false })}
      >
        {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <LogIn aria-hidden data-icon="inline-start" />}
        Join this class
      </Button>
      {result && !result.ok && <FormMessage result={result} />}
    </div>
  );
}

/** Leaves the class after saying what that means. */
export function LeaveClassButton({ classId, title, comeBack }: { classId: string; title: string; comeBack: string }) {
  return (
    <ConfirmDialog
      destructive
      title={`Leave ${title}?`}
      description={`You won't see its sessions, materials, or online room anymore. Work you turned in and your attendance stay with your teachers. ${comeBack}`}
      confirmLabel="Leave class"
      cancelLabel="Stay"
      onConfirm={() => leaveClassAction(classId)}
      trigger={
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
          <LogOut aria-hidden data-icon="inline-start" />
          Leave class
        </Button>
      }
    />
  );
}
