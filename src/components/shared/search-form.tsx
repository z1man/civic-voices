import Link from "next/link";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type SearchFormProps = {
  /** The page that reads `?q=`. */
  action: string;
  /** Current query (from `normalizeSearch(searchParams.q)`). */
  defaultValue?: string;
  /** Accessible name and placeholder, e.g. "Search resources". */
  label: string;
  /** Other filters to keep when searching (empty values are dropped). */
  keep?: Record<string, string | undefined>;
  maxLength?: number;
  className?: string;
};

/** Plain GET search box (works without JavaScript; the query lives in the URL). */
export function SearchForm({ action, defaultValue = "", label, keep = {}, maxLength = 80, className }: SearchFormProps) {
  const kept = Object.entries(keep).filter((entry): entry is [string, string] => !!entry[1]);
  const clearHref = kept.length ? `${action}?${new URLSearchParams(kept).toString()}` : action;
  return (
    <form action={action} role="search" className={cn("relative flex w-full items-center gap-2", className)}>
      {kept.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name="q"
          key={defaultValue}
          defaultValue={defaultValue}
          maxLength={maxLength}
          aria-label={label}
          placeholder={label}
          autoComplete="off"
          className="h-10 bg-card pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {defaultValue && (
          <Link
            href={clearHref}
            scroll={false}
            aria-label="Clear search"
            className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-4" />
          </Link>
        )}
      </div>
      <Button type="submit" variant="outline" className="h-10">
        Search
      </Button>
    </form>
  );
}
