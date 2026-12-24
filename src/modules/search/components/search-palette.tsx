"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Command as CommandPrimitive } from "cmdk";
import { ArrowRight, Search } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { HighlightText } from "@/components/shared/highlight-text";
import { askBeforeLeaving } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import type { SessionUser } from "@/lib/auth/types";
import { parseSearchQuery, SEARCH_MAX, type SearchGroup } from "@/lib/search/types";
import { cn } from "@/lib/utils";
import { matchActions, matchPages, pageLinks, quickActions } from "../pages";

const DEBOUNCE_MS = 200;
const noSubscription = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

type Found = { phrase: string; groups: SearchGroup[]; error: string | null };

/** Fetches matches while the member types: debounced, and an older answer never replaces a newer one. */
function useSiteSearch(open: boolean, phrase: string | null) {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (!open || !phrase) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(phrase)}`, { signal: controller.signal });
        const body = (await response.json()) as { groups?: SearchGroup[]; error?: string };
        setFound({ phrase, groups: body.groups ?? [], error: response.ok ? null : (body.error ?? "Search isn't available right now.") });
      } catch {
        if (!controller.signal.aborted) setFound({ phrase, groups: [], error: "Couldn't reach the site. Check your connection and try again." });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, phrase]);
  return found;
}

export type SearchPaletteProps = {
  user: Pick<SessionUser, "role" | "banned" | "consentStatus">;
  className?: string;
};

/**
 * Search everything (Ctrl/⌘ + K): jump to any page, start something new, or find lessons, classes, events,
 * discussions and more. Enter opens the highlighted result; "See all results" opens the full page.
 */
export function SearchPalette({ user, className }: SearchPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const mac = useSyncExternalStore(noSubscription, isMac, () => false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      setOpen((current) => !current);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const query = useMemo(() => parseSearchQuery(text), [text]);
  const found = useSiteSearch(open, query?.phrase ?? null);
  const current = query && found?.phrase === query.phrase ? found : null;
  const loading = !!query && !current;
  // Keep the previous answer on screen while the next one loads, so the list doesn't flash.
  const shown = query ? (current ?? found) : null;
  const pages = useMemo(() => (query ? matchPages(user, query, 5) : pageLinks(user).filter((link) => !link.admin)), [user, query]);
  const actions = useMemo(() => (query ? matchActions(user, query) : quickActions(user)), [user, query]);
  const matches = shown?.groups.reduce((sum, group) => sum + group.results.length, 0) ?? 0;

  // Start on the best match whenever a new answer arrives (an action once its name is typed); after that the arrow keys
  // and pointer decide.
  const [picked, setPicked] = useState<{ list: string; value: string } | null>(null);
  const list = shown?.phrase ?? "";
  const top = shown?.groups[0];
  const named = query && actions.find((action) => action.label.toLowerCase().startsWith(query.phrase.toLowerCase()));
  const first = named ? `action:${named.href}` : top ? `${top.type}:${top.results[0].id}` : actions[0] ? `action:${actions[0].href}` : pages[0] ? `page:${pages[0].href}` : "all-results";
  const selected = picked?.list === list ? picked.value : first;

  const close = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setText("");
  }, []);

  function go(href: string) {
    close(false);
    const leave = () => router.push(href);
    if (!askBeforeLeaving(leave)) leave();
  }

  const actionGroup = actions.length > 0 && (
    <CommandGroup heading="Quick actions">
      {actions.map((action) => (
        <CommandItem key={action.href} value={`action:${action.href}`} onSelect={() => go(action.href)} className="gap-3 px-2.5 py-2">
          <action.icon aria-hidden className="text-muted-foreground" />
          {action.label}
        </CommandItem>
      ))}
    </CommandGroup>
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-keyshortcuts="Control+K Meta+K"
        className={cn(
          "size-9 rounded-full bg-card p-0 text-muted-foreground shadow-xs hover:text-foreground lg:h-8 lg:w-56 lg:justify-start lg:px-3 lg:font-normal",
          className,
        )}
      >
        <Search aria-hidden className="size-4" />
        <span className="max-lg:sr-only">Search</span>
        <KbdGroup aria-hidden className="ml-auto hidden lg:inline-flex">
          <Kbd>{mac ? "⌘" : "Ctrl"}</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </Button>

      <Dialog open={open} onOpenChange={close}>
        <DialogContent
          showCloseButton={false}
          className="top-[10vh] w-[calc(100%-1.5rem)] max-w-2xl translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 sm:top-[14vh] sm:max-w-2xl"
        >
          <DialogTitle className="sr-only">Search Civic Voices</DialogTitle>
          <DialogDescription className="sr-only">Type to search. Use the arrow keys to choose a result and Enter to open it.</DialogDescription>
          <Command
            shouldFilter={false}
            loop
            label="Search Civic Voices"
            value={selected}
            onValueChange={(value) => setPicked({ list, value })}
            className="rounded-2xl! p-0"
          >
            <div className="flex items-center gap-3 border-b border-border/80 px-4">
              <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <CommandPrimitive.Input
                value={text}
                onValueChange={(value) => {
                  setText(value);
                  listRef.current?.scrollTo({ top: 0 });
                }}
                maxLength={SEARCH_MAX}
                placeholder="Search lessons, classes, events, discussions…"
                className="h-14 w-full bg-transparent text-base outline-hidden placeholder:text-muted-foreground"
              />
              {loading ? <Spinner className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : <Kbd className="hidden sm:inline-flex">Esc</Kbd>}
            </div>
            <p role="status" aria-live="polite" className="sr-only">
              {!query ? "" : loading ? "Searching" : current?.error ? current.error : `${matches + actions.length + pages.length} results`}
            </p>
            <CommandList ref={listRef} className="max-h-[min(60vh,30rem)] scroll-py-2 p-2">
              {/* The highlight starts at the top of the list again after every keystroke, so the best match has to be there. */}
              {named && actionGroup}

              {shown && shown.groups.length > 0 && (
                <div className={cn("transition-opacity", loading && "opacity-60")}>
                  {shown.groups.map((group) => (
                    <CommandGroup key={group.type} heading={group.label}>
                      {group.results.map((result) => (
                        <CommandItem key={`${group.type}:${result.id}`} value={`${group.type}:${result.id}`} onSelect={() => go(result.href)} className="gap-3 px-2.5 py-2">
                          <Emoji name={result.emoji} size={24} decorative className="shrink-0" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              <HighlightText text={result.title} query={query?.terms ?? []} />
                            </span>
                            {(result.meta || result.excerpt) && (
                              <span className="block truncate text-xs text-muted-foreground">{result.meta ?? result.excerpt}</span>
                            )}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  ))}
                </div>
              )}

              {current && (current.error || matches + actions.length + pages.length === 0) && (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {current.error ?? (
                    <>
                      Nothing matches <span className="font-medium text-foreground">“{current.phrase}”</span> yet. Try a shorter word.
                    </>
                  )}
                </p>
              )}

              {!named && actionGroup}

              {pages.length > 0 && (
                <CommandGroup heading={query ? "Pages" : "Go to"}>
                  {pages.map((page) => (
                    <CommandItem key={page.href} value={`page:${page.href}`} onSelect={() => go(page.href)} className="gap-3 px-2.5 py-2">
                      <page.icon aria-hidden className="text-muted-foreground" />
                      <span className="shrink-0 font-medium">{page.label}</span>
                      <span className="hidden min-w-0 truncate text-xs text-muted-foreground sm:inline">{page.description}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {query && (
                <CommandGroup>
                  <CommandItem value="all-results" onSelect={() => go(`/search?q=${encodeURIComponent(query.phrase)}`)} className="gap-3 px-2.5 py-2 text-primary">
                    <ArrowRight aria-hidden className="text-primary" />
                    See all results for “{query.phrase}”
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
