import { cn } from "@/lib/utils";

/** A tiny drawing of the certificate, for cards that lead to one. Decorative, and paper-colored in both themes. */
export function CertificateThumb({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 132 102" aria-hidden focusable="false" className={cn("h-auto w-28 shrink-0 rounded-[3px] shadow-sm ring-1 ring-black/10", className)}>
      <rect width="132" height="102" fill="#fffdf8" />
      <rect x="4.5" y="4.5" width="123" height="93" fill="none" strokeWidth="1.6" className="stroke-midnight" />
      <path d="M13 8.5h106a5 5 0 0 0 5 5v75a5 5 0 0 0-5 5H13a5 5 0 0 0-5-5v-75a5 5 0 0 0 5-5Z" fill="none" strokeWidth="0.7" className="stroke-midnight/45" />
      <g className="fill-midnight/35">
        <rect x="46" y="20" width="40" height="2.4" rx="1.2" />
        <rect x="52" y="50" width="28" height="2" rx="1" />
        <rect x="17" y="80" width="30" height="1" />
        <rect x="85" y="80" width="30" height="1" />
      </g>
      <rect x="41" y="31" width="50" height="8" rx="2" className="fill-midnight" />
      <g fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="stroke-coral">
        <path d="M35 29h-2.5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h.5l-1 2.4 3-2.4" />
        <path d="M97 29h2.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-.5l1 2.4-3-2.4" />
      </g>
      <rect x="35" y="60.5" width="62" height="4" className="fill-sun/70" />
      <rect x="37" y="57.5" width="58" height="4.6" rx="1.4" className="fill-midnight/85" />
      <circle cx="66" cy="80" r="8" className="fill-midnight" />
      <g strokeWidth="1.3" strokeLinecap="round" className="stroke-paper">
        <path d="M62.6 79v2M65 77v6" />
        <path d="M67.3 78v4" className="stroke-sun" />
        <path d="M69.6 79.3v1.4" />
      </g>
    </svg>
  );
}
