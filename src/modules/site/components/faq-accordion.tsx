import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import type { FaqItem, FaqLink } from "../content";

function FaqLinkItem({ link }: { link: FaqLink }) {
  const className =
    "inline-flex items-center gap-1 font-semibold text-primary no-underline! decoration-primary/30 underline-offset-4 hover:underline!";
  if (link.href.startsWith("mailto:")) {
    return (
      <a href={link.href} className={className}>
        <Mail aria-hidden className="size-3.5" />
        {link.label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={className}>
      {link.label}
      <ArrowRight aria-hidden className="size-3.5" />
    </Link>
  );
}

export type FaqAccordionProps = {
  items: FaqItem[];
  /** `single` keeps one answer open at a time. */
  type?: "single" | "multiple";
  /** Open the first item initially. */
  openFirst?: boolean;
  className?: string;
};

/** FAQ answers in an accessible accordion (Radix): keyboard support, `aria-expanded`, reduced-motion safe. */
export function FaqAccordion({ items, type = "multiple", openFirst = false, className }: FaqAccordionProps) {
  const first = openFirst && items[0] ? items[0].id : undefined;
  const content = items.map((item) => (
    <AccordionItem key={item.id} value={item.id} id={`faq-${item.id}`} className="scroll-mt-24 border-border/80">
      <AccordionTrigger className="items-center gap-4 py-5 font-display text-lg leading-snug font-semibold tracking-tight hover:no-underline sm:text-xl">
        {item.question}
      </AccordionTrigger>
      <AccordionContent className="max-w-2xl pb-6 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">
        <p>{item.answer}</p>
        {item.links && item.links.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {item.links.map((link) => (
              <FaqLinkItem key={link.href} link={link} />
            ))}
          </p>
        )}
      </AccordionContent>
    </AccordionItem>
  ));

  const classes = cn("border-y border-border/80", className);
  return type === "single" ? (
    <Accordion type="single" collapsible defaultValue={first} className={classes}>
      {content}
    </Accordion>
  ) : (
    <Accordion type="multiple" defaultValue={first ? [first] : undefined} className={classes}>
      {content}
    </Accordion>
  );
}
