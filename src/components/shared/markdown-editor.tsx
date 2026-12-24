"use client";

import { useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Bold, Eye, Italic, Link2, List, ListOrdered, PenLine, Quote } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useReady } from "@/hooks/use-ready";
import { cn } from "@/lib/utils";

const Markdown = dynamic(() => import("@/components/shared/markdown").then((m) => m.Markdown), {
  loading: () => (
    <div className="space-y-2" aria-label="Loading preview">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  ),
});

type FormatKind = "bold" | "italic" | "link" | "bullet" | "number" | "quote";

const TOOLS: { kind: FormatKind; label: string; shortcut?: string; Icon: typeof Bold }[] = [
  { kind: "bold", label: "Bold", shortcut: "Ctrl+B", Icon: Bold },
  { kind: "italic", label: "Italic", shortcut: "Ctrl+I", Icon: Italic },
  { kind: "link", label: "Link", shortcut: "Ctrl+K", Icon: Link2 },
  { kind: "bullet", label: "Bulleted list", Icon: List },
  { kind: "number", label: "Numbered list", Icon: ListOrdered },
  { kind: "quote", label: "Quote", Icon: Quote },
];

function format(text: string, start: number, end: number, kind: FormatKind) {
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  const wrap = (mark: string, placeholder: string) => {
    const inner = selected || placeholder;
    return {
      text: `${before}${mark}${inner}${mark}${after}`,
      selStart: start + mark.length,
      selEnd: start + mark.length + inner.length,
    };
  };

  if (kind === "bold") return wrap("**", "bold text");
  if (kind === "italic") return wrap("_", "italic text");
  if (kind === "link") {
    const label = selected || "link text";
    const url = "https://";
    return {
      text: `${before}[${label}](${url})${after}`,
      selStart: start + label.length + 3,
      selEnd: start + label.length + 3 + url.length,
    };
  }

  // Line prefixes: expand the selection to whole lines and toggle the prefix.
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const nextBreak = text.indexOf("\n", end);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  const lines = text.slice(lineStart, lineEnd).split("\n");
  const pattern = kind === "bullet" ? /^- / : kind === "number" ? /^\d+\. / : /^> /;
  const allPrefixed = lines.every((l) => pattern.test(l));
  const next = lines.map((l, i) => {
    if (allPrefixed) return l.replace(pattern, "");
    const clean = l.replace(/^(- |\d+\. |> )/, "");
    return `${kind === "bullet" ? "- " : kind === "number" ? `${i + 1}. ` : "> "}${clean}`;
  });
  const block = next.join("\n");
  return {
    text: `${text.slice(0, lineStart)}${block}${text.slice(lineEnd)}`,
    selStart: lineStart,
    selEnd: lineStart + block.length,
  };
}

export type MarkdownEditorProps = {
  /** Form field name — the textarea is submitted with the form in both tabs. */
  name: string;
  id?: string;
  /** Visible label. Omit only if you label the field another way (`aria-label`). */
  label?: React.ReactNode;
  "aria-label"?: string;
  defaultValue?: string;
  /** Controlled value (pair with `onValueChange`). */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Character limit (enforced by the textarea). Default 5,000. */
  maxLength?: number;
  minLength?: number;
  /** Minimum visible rows. Default 8. */
  rows?: number;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Replace the default kindness/privacy helper text, or `false` to hide it. */
  helperText?: React.ReactNode | false;
  /** Field error (e.g. from `getFieldError(state, "body")`). */
  error?: string;
  className?: string;
};

/**
 * Markdown textarea with Write/Preview tabs, a small formatting toolbar (Ctrl+B / Ctrl+I / Ctrl+K),
 * a character counter, and the club's kindness + privacy reminder. Works inside `<form action>`.
 *
 *   <MarkdownEditor name="body" label="Your reply" maxLength={4000} required error={getFieldError(state, "body")} />
 */
export function MarkdownEditor({
  name,
  id,
  label,
  "aria-label": ariaLabel,
  defaultValue = "",
  value: valueProp,
  onValueChange,
  maxLength = 5000,
  minLength,
  rows = 8,
  placeholder = "Write something thoughtful…",
  required,
  disabled,
  autoFocus,
  helperText,
  error,
  className,
}: MarkdownEditorProps) {
  const autoId = useId();
  const fieldId = id ?? `${autoId}-md`;
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp ?? inner;
  const [mode, setMode] = useState<"write" | "preview">("write");
  const ref = useRef<HTMLTextAreaElement>(null);
  const ready = useReady();

  const setValue = (next: string) => {
    if (valueProp === undefined) setInner(next);
    onValueChange?.(next);
  };

  const apply = (kind: FormatKind) => {
    const el = ref.current;
    if (!el || disabled) return;
    const result = format(value, el.selectionStart, el.selectionEnd, kind);
    if (result.text.length > maxLength) return;
    setValue(result.text);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result.selStart, result.selEnd);
    });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const key = event.key.toLowerCase();
    const kind = key === "b" ? "bold" : key === "i" ? "italic" : key === "k" ? "link" : null;
    if (kind) {
      // Also stops the sidebar's global Ctrl+B toggle from firing while formatting.
      event.preventDefault();
      event.stopPropagation();
      apply(kind);
    }
  };

  const count = value.length;
  const ratio = count / maxLength;
  const helpId = `${fieldId}-help`;
  const countId = `${fieldId}-count`;
  const errorId = `${fieldId}-error`;
  const describedBy = [helperText !== false ? helpId : null, countId, error ? errorId : null].filter(Boolean).join(" ");

  return (
    <div data-slot="markdown-editor" className={cn("grid gap-2", className)}>
      {label && (
        <Label htmlFor={fieldId} className="text-sm font-semibold">
          {label}
          {required && (
            <span aria-hidden className="text-coral-ink">
              *
            </span>
          )}
        </Label>
      )}
      <Tabs
        value={mode}
        onValueChange={(v) => setMode(v as "write" | "preview")}
        className={cn(
          "gap-0 overflow-hidden rounded-xl border border-input bg-card shadow-xs transition-[border-color,box-shadow]",
          "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
          error && "border-destructive/60 focus-within:border-destructive focus-within:ring-destructive/20",
          disabled && "opacity-60",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/40 px-1.5">
          <TabsList variant="line" className="h-10" aria-label="Editor mode">
            <TabsTrigger value="write" className="px-2.5">
              <PenLine aria-hidden />
              Write
            </TabsTrigger>
            <TabsTrigger value="preview" className="px-2.5">
              <Eye aria-hidden />
              Preview
            </TabsTrigger>
          </TabsList>
          {mode === "write" && (
            <div role="toolbar" aria-label="Formatting" aria-controls={fieldId} className="flex items-center gap-0.5">
              {TOOLS.map(({ kind, label: toolLabel, shortcut, Icon }) => (
                <Tooltip key={kind}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => apply(kind)}
                      disabled={disabled}
                      aria-label={shortcut ? `${toolLabel} (${shortcut})` : toolLabel}
                      className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none max-sm:[&:nth-child(n+4)]:hidden"
                    >
                      <Icon aria-hidden className="size-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    {toolLabel}
                    {shortcut && <span className="opacity-70">{shortcut}</span>}
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          )}
        </div>

        <TabsContent value="write" forceMount className="data-[state=inactive]:hidden">
          <textarea
            ref={ref}
            inert={!ready}
            id={fieldId}
            name={name}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={maxLength}
            minLength={minLength}
            rows={rows}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            autoFocus={autoFocus}
            aria-label={label ? undefined : ariaLabel}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy || undefined}
            className="block max-h-[60vh] min-h-40 w-full resize-y bg-transparent px-4 py-3 text-[0.9375rem] leading-relaxed outline-none placeholder:text-muted-foreground/80 [field-sizing:content]"
          />
        </TabsContent>
        <TabsContent value="preview" className="min-h-40 px-4 py-3">
          {value.trim() ? (
            <Markdown source={value} size="sm" />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing to preview yet — switch to Write to start.</p>
          )}
        </TabsContent>

        <div className="flex items-center justify-between gap-3 border-t border-border/70 px-4 py-2 text-xs text-muted-foreground">
          <span className="hidden sm:inline">
            Markdown supported: **bold**, _italic_, lists, &gt; quotes, [links](https://…)
          </span>
          <span
            id={countId}
            className={cn(
              "ml-auto tabular-nums",
              ratio >= 1 ? "font-semibold text-destructive" : ratio >= 0.9 ? "font-semibold text-sun-ink" : undefined,
            )}
          >
            {count.toLocaleString("en-US")} / {maxLength.toLocaleString("en-US")}
            <span className="sr-only"> characters</span>
          </span>
        </div>
      </Tabs>
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {helperText !== false && (
        <p id={helpId} className="text-xs leading-relaxed text-muted-foreground">
          {helperText ?? (
            <>
              Be kind and specific — critique ideas, not people. Keep it private: no full names, addresses, phone
              numbers, or schedules.
            </>
          )}
        </p>
      )}
    </div>
  );
}
