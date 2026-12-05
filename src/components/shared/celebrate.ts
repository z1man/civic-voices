/**
 * Celebration helper — a canvas-confetti burst in brand colors. Client-only (call from event handlers or
 * effects). Respects `prefers-reduced-motion` (does nothing). Uses its own canvas without a Web Worker so
 * it works under the site's Content-Security-Policy.
 *
 *   import { celebrate } from "@/components/shared/celebrate";
 *   if (result.data.isPersonalBest) celebrate("stars");
 */
import type confettiType from "canvas-confetti";

export type CelebrationKind = "burst" | "cannons" | "stars" | "rain";

export const CELEBRATION_COLORS = ["#146A6D", "#E86C55", "#FFC759", "#3E9B5B", "#5BA4E6", "#6E56CF", "#B34A8C"];

type Fire = confettiType.CreateTypes;
let firePromise: Promise<Fire> | null = null;

function getFire(): Promise<Fire> {
  firePromise ??= import("canvas-confetti").then(({ default: confetti }) =>
    confetti.create(undefined, { resize: true, useWorker: false, disableForReducedMotion: true }),
  );
  return firePromise;
}

/** True when the user asked the OS for less motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type CelebrateOptions = {
  /** Origin in viewport fractions (0–1). Default: center, slightly above middle. */
  origin?: { x: number; y: number };
  /** Override colors (hex). */
  colors?: string[];
};

/** Fire a celebration. Resolves when the particles are launched (not when they land). */
export async function celebrate(kind: CelebrationKind = "burst", options: CelebrateOptions = {}): Promise<void> {
  if (typeof window === "undefined" || prefersReducedMotion()) return;
  const fire = await getFire();
  const colors = options.colors ?? CELEBRATION_COLORS;
  const origin = options.origin ?? { x: 0.5, y: 0.45 };
  const base = { colors, disableForReducedMotion: true, zIndex: 100 } as const;

  switch (kind) {
    case "cannons":
      void fire({ ...base, particleCount: 70, angle: 60, spread: 60, startVelocity: 55, origin: { x: 0, y: 0.75 } });
      void fire({ ...base, particleCount: 70, angle: 120, spread: 60, startVelocity: 55, origin: { x: 1, y: 0.75 } });
      return;
    case "stars":
      void fire({ ...base, particleCount: 36, spread: 360, startVelocity: 28, gravity: 0.6, ticks: 90, scalar: 1.3, shapes: ["star"], origin });
      void fire({ ...base, particleCount: 18, spread: 360, startVelocity: 18, gravity: 0.5, ticks: 80, scalar: 0.8, shapes: ["circle"], origin });
      return;
    case "rain":
      void fire({ ...base, particleCount: 120, angle: 270, spread: 180, startVelocity: 12, gravity: 0.8, ticks: 260, origin: { x: 0.5, y: -0.1 } });
      return;
    case "burst":
    default:
      void fire({ ...base, particleCount: 90, spread: 75, startVelocity: 42, scalar: 1, origin });
      void fire({ ...base, particleCount: 40, spread: 120, startVelocity: 25, decay: 0.92, scalar: 0.8, origin });
  }
}
