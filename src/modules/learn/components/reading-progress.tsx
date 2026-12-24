"use client";

import { useEffect, useRef } from "react";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

/**
 * A thin line across the top of the window that fills up while the reader moves through an element. It follows
 * the scroll position instead of animating, so it's fine with reduced motion. Decorative.
 */
export function ReadingProgress({ targetId, tone = "teal" }: { targetId: string; tone?: Tone }) {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const target = document.getElementById(targetId);
      if (!target || !bar.current) return;
      const { top, height } = target.getBoundingClientRect();
      const distance = Math.max(1, height - window.innerHeight * 0.6);
      const read = Math.min(1, Math.max(0, (window.innerHeight * 0.2 - top) / distance));
      bar.current.style.transform = `scaleX(${read.toFixed(4)})`;
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [targetId]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] print:hidden">
      <div ref={bar} className={cn("h-full origin-left", toneClasses(tone).fill)} style={{ transform: "scaleX(0)" }} />
    </div>
  );
}
