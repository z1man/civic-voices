"use client";

import { useEffect, useRef } from "react";
import { inView, useReducedMotionConfig } from "motion/react";
import { cn } from "@/lib/utils";

export type RevealProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Stagger delay in ms (e.g. `index * 80`). */
  delay?: number;
};

/**
 * Subtle fade-and-rise as content scrolls into view. Progressive: the server renders content visible,
 * and only blocks that start below the fold are hidden (after hydration) and revealed on entry — so
 * nothing on screen ever blinks, and no-JS / reduced-motion visitors simply see everything.
 */
export function Reveal({ delay = 0, className, style, ...props }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotionConfig();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "hidden";
    // The huge top margin also reveals blocks the visitor has already scrolled past (fast scrolls,
    // anchor jumps), so nothing can stay hidden above the viewport. inView stops after the first entry.
    const stop = inView(
      el,
      () => {
        el.dataset.reveal = "shown";
      },
      { margin: "100000px 0px -8% 0px" },
    );
    return () => {
      stop();
      delete el.dataset.reveal;
    };
  }, [reduceMotion]);

  return (
    <div
      ref={ref}
      className={cn(
        "transition-[opacity,translate] delay-(--reveal-delay) duration-700 ease-out-soft",
        "data-[reveal=hidden]:translate-y-6 data-[reveal=hidden]:opacity-0 data-[reveal=hidden]:delay-0 data-[reveal=hidden]:duration-0",
        className,
      )}
      style={{ ...style, "--reveal-delay": `${delay}ms` } as React.CSSProperties}
      {...props}
    />
  );
}
