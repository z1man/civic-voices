import Form from "next/form";
import Link from "next/link";
import { Flag, HeartHandshake, Search, ShieldCheck, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SEARCH_MAX, SEARCH_MIN } from "../constants";

/** GET search box (client-side navigation via `next/form`, works without JavaScript too). */
export function ForumSearchForm({
  defaultValue = "",
  category,
  autoFocus = false,
  stacked = false,
  className,
}: {
  defaultValue?: string;
  /** Keep a category filter when searching again from the results page. */
  category?: string;
  autoFocus?: boolean;
  /** Put the button under the field (narrow side panels). */
  stacked?: boolean;
  className?: string;
}) {
  return (
    <Form
      action="/forum/search"
      role="search"
      aria-label="Search the forum"
      className={cn(stacked ? "grid gap-2" : "flex gap-2", className)}
    >
      {category && <input type="hidden" name="category" value={category} />}
      <div className="relative min-w-0 flex-1">
        <label htmlFor="forum-search-q" className="sr-only">
          Search discussions and replies
        </label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="forum-search-q"
          type="search"
          name="q"
          defaultValue={defaultValue}
          minLength={SEARCH_MIN}
          maxLength={SEARCH_MAX}
          required
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder="Search discussions…"
          className="h-10 bg-card pl-9"
        />
      </div>
      <Button type="submit" variant="secondary" className={cn("h-10 px-4", stacked && "w-full")}>
        Search
      </Button>
    </Form>
  );
}

const GUIDELINES = [
  { icon: HeartHandshake, text: "Be kind and curious — question ideas, never people." },
  { icon: ShieldCheck, text: "Keep personal details private: no phone numbers, addresses or social handles." },
  { icon: UserRoundCheck, text: "Moderators review posts, so yours may show “Awaiting approval” for a little while." },
  { icon: Flag, text: "See something unkind or worrying? Press Report — only moderators see it." },
] as const;

/** The forum's short community promise (aside on /forum and the composer pages). */
export function ForumGuidelines({ className }: { className?: string }) {
  return (
    <aside aria-labelledby="forum-guidelines-title" className={cn("rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className)}>
      <h2 id="forum-guidelines-title" className="font-display text-lg font-semibold tracking-tight">
        How we talk here
      </h2>
      <ul className="mt-4 grid gap-3.5 text-sm text-muted-foreground">
        {GUIDELINES.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-ink" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <Link
        href="/guidelines"
        className="mt-4 inline-flex text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Read the community guidelines
      </Link>
    </aside>
  );
}
