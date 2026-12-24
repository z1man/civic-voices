"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Copy text to the clipboard (with a fallback for older or insecure contexts). Resolves to false when it fails. */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall back below (e.g. permissions or an insecure context)
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

export type CopyButtonProps = Omit<React.ComponentProps<typeof Button>, "onClick" | "children" | "value"> & {
  /** The text to copy. Never logged. */
  value: string;
  /** Visible label (omit with `iconOnly`). */
  label?: string;
  /** Accessible name for icon-only buttons, e.g. "Copy invite code". */
  srLabel?: string;
  iconOnly?: boolean;
  /** Toast after copying. */
  toastMessage?: string;
};

/** Copy-to-clipboard button with a check-mark confirmation and a toast. */
export function CopyButton({
  value,
  label = "Copy",
  srLabel,
  iconOnly = false,
  toastMessage = "Copied to the clipboard.",
  variant = "outline",
  size,
  className,
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    const success = await writeClipboard(value);
    if (!success) {
      toast.error("Couldn't copy automatically — select the text and copy it instead.");
      return;
    }
    setCopied(true);
    toast.success(toastMessage);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  const Icon = copied ? Check : Copy;
  return (
    <Button
      type="button"
      variant={variant}
      size={size ?? (iconOnly ? "icon-sm" : "sm")}
      onClick={copy}
      aria-label={iconOnly ? (srLabel ?? label) : srLabel}
      className={cn(copied && "text-leaf-ink", className)}
      {...props}
    >
      <Icon aria-hidden data-icon={iconOnly ? undefined : "inline-start"} />
      {!iconOnly && (copied ? "Copied" : label)}
    </Button>
  );
}
