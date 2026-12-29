import { cn } from "@/lib/utils";

const point = (angle: number, radius: number) =>
  `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;

/** The wavy edge of a wax seal, as an SVG path in a 100 × 100 box. */
function scallopedEdge(waves: number, outer: number, inner: number): string {
  const step = (Math.PI * 2) / waves;
  const curves = Array.from({ length: waves }, (_, index) => `Q${point((index + 0.5) * step, outer)} ${point((index + 1) * step, inner)}`);
  return `M${point(0, inner)}${curves.join("")}Z`;
}

const EDGE = scallopedEdge(26, 51.5, 45.5);

/** The club's seal: the voice wave from the logo, with the pillars around it. `--seal` recolors it. Decorative. */
export function CertificateSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden focusable="false" className={cn("shrink-0", className)}>
      <defs>
        <path id="certificate-seal-ring" d="M50 50m-32.4 0a32.4 32.4 0 1 1 64.8 0a32.4 32.4 0 1 1-64.8 0" />
      </defs>
      <path d={EDGE} className="fill-(--seal,var(--color-midnight))" />
      <circle cx="50" cy="50" r="41.5" fill="none" strokeWidth="0.8" className="stroke-sun" />
      <circle cx="50" cy="50" r="27" fill="none" strokeWidth="0.8" className="stroke-sun" />
      <text className="fill-paper font-sans text-[6.1px] font-bold">
        <textPath href="#certificate-seal-ring" textLength="201" lengthAdjust="spacing">
          CIVIC VOICES · SPEAK · THINK · CONNECT · SERVE ·
        </textPath>
      </text>
      <g strokeLinecap="round" strokeWidth="4.6" fill="none">
        <path d="M37.5 46.5v7" className="stroke-paper" />
        <path d="M45.8 39v22" className="stroke-paper" />
        <path d="M54.2 42.5v15" className="stroke-sun" />
        <path d="M62.5 47.5v5" className="stroke-paper" />
      </g>
    </svg>
  );
}
