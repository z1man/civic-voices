"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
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
type BrowserNavigation = EventTarget & { traverseTo(key: string): unknown };

/** The guard on screen, while it has unsaved changes to protect. */
let guarding: ((leave: Leave) => void) | null = null;

/**
 * For code that changes pages without a link, such as a command palette. True when there are unsaved changes: the
 * person is asked, and `leave` runs if they choose to go.
 *
 *   const go = () => router.push(href);
 *   if (!askBeforeLeaving(go)) go();
 */
export function askBeforeLeaving(leave: Leave): boolean {
  guarding?.(leave);
  return guarding !== null;
}

/**
 * Keeps unsaved changes from getting lost: asks before a link inside the app leaves the page (tabs included), before
 * Back and Forward where the browser can hold them, and lets the browser ask before a reload or a closed tab. `off`
 * turns it off for a reload the person chose.
 */
export function UnsavedGuard({ dirty, off }: { dirty: boolean; off?: RefObject<boolean> }) {
  const router = useRouter();
  const [leave, setLeave] = useState<Leave | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const ask = (next: Leave) => setLeave(() => next);
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!off?.current) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname && link.hash) return;
      // Before React sees the click, so the link doesn't navigate.
      event.preventDefault();
      event.stopPropagation();
      const destination = `${link.pathname}${link.search}${link.hash}`;
      ask(() => router.push(destination));
    };
    const navigation = (window as { navigation?: BrowserNavigation }).navigation;
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as BackOrForward;
      if (navigationType !== "traverse" || !event.cancelable || leaving.current) return;
      event.preventDefault();
      ask(() => {
        leaving.current = true;
        navigation?.traverseTo(destination.key);
      });
    };

    guarding = ask;
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      if (guarding === ask) guarding = null;
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [dirty, off, router]);

  return (
    <AlertDialog open={leave !== null} onOpenChange={(open) => !open && setLeave(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-xl font-semibold">Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>Your changes on this page aren&apos;t saved yet, and will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setLeave(null);
              leave?.();
            }}
          >
            Leave without saving
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
