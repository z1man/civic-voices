import Form from "next/form";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * "Have a code?" — a plain GET form to `/signup?code=…` (the sign-up page normalizes and prefills the
 * code). Works without JavaScript; `next/form` adds prefetching and client-side navigation.
 * Styled for the fixed sun-yellow card on /join (same colors in light and dark mode).
 */
export function InviteCodeForm({ disabled = false, className }: { disabled?: boolean; className?: string }) {
  return (
    <Form action="/signup" className={cn("space-y-2.5", className)}>
      <label htmlFor="join-invite-code" className="text-sm font-semibold">
        Invite code
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Input
          id="join-invite-code"
          name="code"
          required
          disabled={disabled}
          placeholder="CIVIC-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
          aria-describedby="join-invite-code-help"
          className="h-11 border-midnight/20 bg-paper font-mono tracking-wider text-midnight uppercase placeholder:tracking-wider placeholder:text-midnight/45 focus-visible:border-midnight/40 focus-visible:ring-midnight/25 dark:border-midnight/20 dark:bg-paper"
        />
        <Button type="submit" size="lg" disabled={disabled} className="h-11 shrink-0 rounded-full bg-midnight px-5 text-paper hover:bg-midnight/85 focus-visible:ring-midnight/30">
          Continue
          <ArrowRight aria-hidden data-icon="inline-end" />
        </Button>
      </div>
      <p id="join-invite-code-help" className="text-xs opacity-80">
        Next you&apos;ll choose a username and display name. We never ask for your email or a photo.
      </p>
    </Form>
  );
}
