import Link from "next/link";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "/speech", label: "Studio" },
  { href: "/speech/timer", label: "Timing lights" },
  { href: "/speech/topics", label: "Table Topics" },
  { href: "/speech/log", label: "My speech log" },
  { href: "/speech/feedback", label: "Feedback requests" },
];

export function SpeechNav({ current }: { current: string }) {
  return <nav aria-label="Speech Studio" className="mb-6 flex flex-wrap gap-1.5">
    {LINKS.map((link) => <Button key={link.href} asChild size="lg" variant={current === link.href ? "secondary" : "ghost"}>
      <Link href={link.href} aria-current={current === link.href ? "page" : undefined}>{link.label}</Link>
    </Button>)}
  </nav>;
}
