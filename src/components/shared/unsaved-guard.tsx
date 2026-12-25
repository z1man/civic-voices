"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Leave = () => void;

/** The part of the browser's Navigation API used here. TypeScript doesn't know it yet, and not every browser has it. */
type BackOrForward = Event & { navigationType: string; destination: { key: string } };
type BrowserNavigation = EventTarget & { currentEntry: { key: string } | null; traverseTo(key: string): { finished: Promise<unknown> } };

type Check = {
  /** Would leaving the page right now lose something? */
  unsaved: () => boolean;
  /** For pages that do something better than asking, such as saving first. */
  onLeave?: (leave: Leave) => void;
};
/** Every form and editor on screen registers here. */
const checks = new Set<Check>();
const unsavedChecks = () => [...checks].filter((check) => check.unsaved());

/** Is there something on the page that isn't saved? For code that would change the page by itself. */
export const hasUnsavedChanges = (): boolean => unsavedChecks().length > 0;

/** Shows the question; set by the `UnsavedDialog` in the shell. */
let ask: ((leave: Leave) => void) | null = null;

/**
 * For code that changes pages without a link, such as a command palette. True when there are unsaved changes: the
 * person is asked, and `leave` runs if they choose to go.
 *
 *   const go = () => router.push(href);
 *   if (!askBeforeLeaving(go)) go();
 */
export function askBeforeLeaving(leave: Leave): boolean {
  const unsaved = unsavedChecks();
  if (unsaved.length === 0) return false;
  const answer = unsaved.find((check) => check.onLeave)?.onLeave ?? ask;
  answer?.(leave);
  return answer !== null;
}

/** For editors that know whether they have unsaved changes. `off` turns it off for a reload the person chose. */
export function useUnsavedChanges(dirty: boolean, off?: RefObject<boolean>): void {
  const unsaved = useEffectEvent(() => dirty && !off?.current);
  useEffect(() => {
    const check = { unsaved: () => unsaved() };
    checks.add(check);
    return () => void checks.delete(check);
  }, []);
}

/** For pages that save by themselves when someone leaves: `onLeave` calls `leave` once everything is safe. */
export function useSaveBeforeLeaving(dirty: boolean, onLeave: (leave: Leave) => void): void {
  const unsaved = useEffectEvent(() => dirty);
  const save = useEffectEvent(onLeave);
  useEffect(() => {
    const check = { unsaved: () => unsaved(), onLeave: (leave: Leave) => save(leave) };
    checks.add(check);
    return () => void checks.delete(check);
  }, []);
}

/** A single line counts once it's as long as a sentence, such as a question for Q&A. A name or a title is quick to type again. */
const LONG_LINE = 30;

const longTexts = (form: HTMLFormElement) =>
  Array.from(form.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input:not([type]), input[type="text"]'), (field) =>
    field instanceof HTMLTextAreaElement || field.value.length >= LONG_LINE ? field.value.trim() : "",
  ).join("\n");

const isAnswer = (value: unknown): value is { ok: boolean } => !!value && typeof value === "object" && "ok" in value;

/**
 * For plain forms: longer text typed into them counts as unsaved until it was sent and `answer` (the last result of the
 * action) is a success. Text typed while it was on its way still counts, and so does everything after a failed save.
 * `useActionForm` does this by itself.
 */
export function useUnsavedText(form: RefObject<HTMLFormElement | null>, answer: unknown, enabled = true): void {
  /** What the form said when it opened, or when the text that is saved now was sent. */
  const safe = useRef<{ form: HTMLFormElement; text: string } | null>(null);
  /** On its way, without an answer yet. */
  const sent = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const remember = () => {
      if (form.current && safe.current?.form !== form.current) safe.current = { form: form.current, text: longTexts(form.current) };
    };
    const onSubmit = (event: Event) => {
      if (form.current && event.target === form.current) sent.current ??= longTexts(form.current);
    };
    const check = {
      unsaved: () => {
        if (!form.current || safe.current?.form !== form.current) return false;
        const now = longTexts(form.current);
        return now !== safe.current.text && now.trim() !== "";
      },
    };
    remember();
    // A form in a dialog appears later. Before anyone can type into it, it gets the focus.
    document.addEventListener("focusin", remember);
    document.addEventListener("submit", onSubmit, true);
    checks.add(check);
    return () => {
      document.removeEventListener("focusin", remember);
      document.removeEventListener("submit", onSubmit, true);
      checks.delete(check);
    };
  }, [form, enabled]);

  useEffect(() => {
    if (!isAnswer(answer)) return;
    if (answer.ok && form.current) safe.current = { form: form.current, text: sent.current ?? longTexts(form.current) };
    sent.current = null;
  }, [form, answer]);
}

/**
 * Once in every shell. Asks before a link inside the app leaves unsaved changes behind (tabs included), before Back and
 * Forward where the browser can hold them, and lets the browser ask before a reload or a closed tab.
 */
export function UnsavedDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const [question, setQuestion] = useState<{ leave: Leave; page: string } | null>(null);
  /** They chose to go: the next Back or Forward, or click on this link, passes. */
  const leaving = useRef(false);
  const chosen = useRef<HTMLAnchorElement | null>(null);
  // The browser doesn't hold every Back. Once the page is gone, there is nothing left to ask.
  if (question && question.page !== pathname) setQuestion(null);
  const page = useEffectEvent(() => pathname);

  useEffect(() => {
    const show = (leave: Leave) => setQuestion({ leave, page: page() });
    const onUnload = (event: BeforeUnloadEvent) => {
      if (unsavedChecks().length > 0) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname && link.hash) return;
      if (link === chosen.current) return;
      const destination = `${link.pathname}${link.search}${link.hash}`;
      const go = () => {
        if (!link.isConnected) return router.push(destination);
        // A link in a text is a plain one: it would load the whole page, and the browser would ask again.
        const open = (again: MouseEvent) => {
          if (again.defaultPrevented) return;
          again.preventDefault();
          router.push(destination);
        };
        // Click once more, for everything else the link does: closing its menu, marking a notification as read.
        chosen.current = link;
        window.addEventListener("click", open);
        link.click();
        window.removeEventListener("click", open);
        chosen.current = null;
      };
      // The link doesn't navigate then, but still does the rest, such as closing the menu on a phone.
      if (askBeforeLeaving(go)) event.preventDefault();
    };
    const navigation = (window as { navigation?: BrowserNavigation }).navigation;
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as BackOrForward;
      if (navigationType !== "traverse") return;
      if (leaving.current) {
        leaving.current = false;
        return;
      }
      if (!event.cancelable) return;
      const go = () => {
        if (!navigation || navigation.currentEntry?.key === destination.key) return;
        leaving.current = true;
        navigation.traverseTo(destination.key).finished.catch(() => (leaving.current = false));
      };
      if (askBeforeLeaving(go)) event.preventDefault();
    };

    ask = show;
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      if (ask === show) ask = null;
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [router]);

  return (
    <AlertDialog open={question !== null} onOpenChange={(open) => !open && setQuestion(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-xl font-semibold">Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>What you changed on this page isn&apos;t saved yet, and will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setQuestion(null);
              question?.leave();
            }}
          >
            Leave without saving
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
