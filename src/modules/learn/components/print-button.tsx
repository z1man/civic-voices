"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the print window. The page it sits on brings its own print styles (see `../print`). */
export function PrintButton({ label, ...props }: { label: string } & Omit<React.ComponentProps<typeof Button>, "children" | "onClick" | "type">) {
  return (
    <Button type="button" onClick={() => window.print()} {...props}>
      <Printer aria-hidden data-icon="inline-start" />
      {label}
    </Button>
  );
}
