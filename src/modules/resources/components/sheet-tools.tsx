"use client";

import { useState } from "react";
import { Check, ClipboardCopy, Printer } from "lucide-react";
import { toast } from "sonner";
import { writeClipboard } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";

const KEPT_ATTRIBUTES = new Set(["href", "start", "colspan", "rowspan"]);

/** The rendered text as plain HTML a word processor understands: table lines, box characters, absolute links. */
function documentHtml(source: HTMLElement, title: string): string {
  const copy = source.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll(".sr-only")) hidden.remove();
  for (const box of copy.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) box.replaceWith(box.checked ? "☑ " : "☐ ");
  for (const link of copy.querySelectorAll("a")) link.setAttribute("href", new URL(link.getAttribute("href") ?? "", location.href).toString());
  for (const element of copy.querySelectorAll("*")) {
    for (const { name } of [...element.attributes]) if (!KEPT_ATTRIBUTES.has(name)) element.removeAttribute(name);
  }
  for (const table of copy.querySelectorAll("table")) {
    table.setAttribute("border", "1");
    table.setAttribute("style", "border-collapse:collapse;width:100%");
  }
  for (const cell of copy.querySelectorAll("th, td")) {
    cell.setAttribute("style", "border:1px solid #999;padding:6px 8px;text-align:left;vertical-align:top");
    // Empty cells collapse to a line without something in them.
    if (!cell.textContent?.trim()) cell.innerHTML = "&nbsp;";
  }
  const heading = document.createElement("h1");
  heading.textContent = title;
  return heading.outerHTML + copy.innerHTML;
}

async function copyRich(html: string, text: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([text], { type: "text/plain" }),
        }),
      ]);
      return true;
    }
  } catch {
    // Not allowed or not supported: copy the text on its own.
  }
  return writeClipboard(text);
}

/** Take a guide or template with you: on paper, as a PDF, or into a document you can type in. */
export function SheetTools({ sheetId, title }: { sheetId: string; title: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const sheet = document.getElementById(sheetId);
    const text = sheet?.innerText.replaceAll(" (opens in a new tab)", "");
    if (sheet && (await copyRich(documentHtml(sheet, title), `${title}\n\n${text}`))) {
      setCopied(true);
      toast.success("Copied. Paste it into Google Docs or Word to fill it in.");
      setTimeout(() => setCopied(false), 2500);
    } else {
      toast.error("Couldn't copy it. Select the text and copy it instead.");
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="lg" onClick={copy}>
        {copied ? <Check aria-hidden data-icon="inline-start" className="text-leaf-ink" /> : <ClipboardCopy aria-hidden data-icon="inline-start" />}
        Copy to a document
      </Button>
      <Button type="button" variant="outline" size="lg" onClick={() => window.print()}>
        <Printer aria-hidden data-icon="inline-start" />
        Print or save as PDF
      </Button>
    </div>
  );
}
