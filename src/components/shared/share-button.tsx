"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, Mail, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { writeClipboard } from "@/components/shared/copy-button";

export type ShareButtonProps = Omit<React.ComponentProps<typeof Button>, "onClick" | "children"> & {
  /** What is being shared, e.g. the event title (email subject and share-sheet title). */
  title: string;
  /** App path such as "/events/spring-debate"; defaults to the current page. */
  path?: string;
  label?: string;
};

/**
 * Share a page: copy the link, email it, or open the device's share sheet where there is one. No third-party
 * widgets or scripts. Only the page address and title are shared, never anything about the member.
 */
export function ShareButton({ title, path, label = "Share", variant = "outline", size = "sm", ...props }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const address = () => (path ? new URL(path, window.location.origin).toString() : window.location.href.split("#")[0]);

  async function copy() {
    if (!(await writeClipboard(address()))) {
      toast.error("Couldn't copy the link — copy it from the address bar instead.");
      return;
    }
    setCopied(true);
    toast.success("Link copied.");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  async function shareSheet() {
    try {
      await navigator.share({ title, url: address() });
    } catch (error) {
      // Closing the sheet rejects with AbortError; that isn't a problem to report.
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant={variant} size={size} {...props}>
          {copied ? <Check aria-hidden data-icon="inline-start" /> : <Share2 aria-hidden data-icon="inline-start" />}
          {copied ? "Copied" : label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => void copy()}>
          <Link2 aria-hidden />
          Copy link
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${title}\n${address()}`)}`;
          }}
        >
          <Mail aria-hidden />
          Email a link
        </DropdownMenuItem>
        {/* The menu only mounts after a click, so `navigator` is always the browser's here. */}
        {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
          <DropdownMenuItem onSelect={() => void shareSheet()}>
            <Share2 aria-hidden />
            More options…
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
