"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { tryAction } from "@/lib/actions";
import { startAttemptAction } from "../actions";

export function StartQuizButton({
  quizId,
  mode = "practice",
  label = "Start practice",
}: {
  quizId?: string;
  mode?: "practice" | "daily";
  label?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <Button size="lg" disabled={pending} aria-busy={pending} onClick={() => {
        setError(null);
        startTransition(async () => {
          const result = await tryAction(startAttemptAction({ quizId, mode }));
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.push(`/practice/attempt/${result.data.attemptId}`);
        });
      }}>
        {pending ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <ArrowRight aria-hidden />}
        {pending ? "Getting ready..." : label}
      </Button>
      <FormMessage result={error ? { ok: false, error } : null} />
    </div>
  );
}
