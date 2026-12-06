import Link from "next/link";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "/feedback", label: "My feedback" },
  { href: "/feedback/updates", label: "What's new" },
];

export function FeedbackNav({ current }: { current: string }) {
  return (
    <nav aria-label="Feedback" className="mb-6 flex flex-wrap gap-1.5">
      {LINKS.map((link) => (
        <Button key={link.href} asChild size="lg" variant={current === link.href ? "secondary" : "ghost"}>
          <Link href={link.href} aria-current={current === link.href ? "page" : undefined}>{link.label}</Link>
        </Button>
      ))}
    </nav>
  );
}
