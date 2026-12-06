"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog (the members-area chrome is hidden in print). */
export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return (
    <Button type="button" size="lg" onClick={() => window.print()}>
      <Printer aria-hidden data-icon="inline-start" />
      {label}
    </Button>
  );
}
