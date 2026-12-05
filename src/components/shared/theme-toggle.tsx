"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const THEMES = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

const noopSubscribe = () => () => {};
/** True after hydration — the stored theme is only known on the client. */
function useMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * Icon button that opens a Light / Dark / System menu. Use in headers and toolbars.
 *
 *   <ThemeToggle />
 */
export function ThemeToggle({ className, align = "end" }: { className?: string; align?: "start" | "center" | "end" }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className={cn("text-muted-foreground hover:text-foreground", className)}>
          <Sun aria-hidden className="dark:hidden" />
          <Moon aria-hidden className="hidden dark:block" />
          <span className="sr-only">Change theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-40">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mounted ? theme : undefined} onValueChange={setTheme}>
          {THEMES.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Segmented Light / Dark / System control — for settings pages and menus.
 *
 *   <ThemeSwitcher />
 */
export function ThemeSwitcher({ className, size = "md" }: { className?: string; size?: "sm" | "md" }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <RadioGroupPrimitive.Root
      value={mounted ? (theme ?? "system") : ""}
      onValueChange={setTheme}
      orientation="horizontal"
      aria-label="Theme"
      className={cn("grid grid-cols-3 gap-1 rounded-lg bg-muted p-1", className)}
    >
      {THEMES.map(({ value, label, Icon }) => (
        <RadioGroupPrimitive.Item
          key={value}
          value={value}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-md font-medium text-muted-foreground transition-colors outline-none",
            "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
            "data-[state=checked]:bg-card data-[state=checked]:text-foreground data-[state=checked]:shadow-xs",
            size === "sm" ? "h-7 px-2 text-xs [&_svg]:size-3.5" : "h-8 px-2.5 text-sm [&_svg]:size-4",
          )}
        >
          <Icon aria-hidden />
          {label}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
