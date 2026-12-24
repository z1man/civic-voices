import Link from "next/link";
import { ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * What a visitor can do about a course: members open it, everyone else sees how to join or signs in and lands on
 * the course. Nothing here depends on (or shows) a member's progress.
 */
export function CourseCta({ slug, signedIn, className }: { slug: string; signedIn: boolean; className?: string }) {
  if (signedIn) {
    return (
      <Button asChild size="lg" className={cn("h-11 rounded-full px-5", className)}>
        <Link href={`/learn/${slug}`}>Open the course<ArrowRight aria-hidden data-icon="inline-end" /></Link>
      </Button>
    );
  }
  return (
    <div className={cn("flex flex-wrap gap-2.5", className)}>
      <Button asChild size="lg" className="h-11 rounded-full px-5">
        <Link href="/join">How to join<ArrowRight aria-hidden data-icon="inline-end" /></Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="h-11 rounded-full bg-card/70 px-5">
        <Link href={`/login?next=${encodeURIComponent(`/learn/${slug}`)}`}><LogIn aria-hidden data-icon="inline-start" />Member sign in</Link>
      </Button>
    </div>
  );
}
