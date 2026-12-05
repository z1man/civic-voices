import Link from "next/link";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";

export type LogoMarkProps = {
  className?: string;
  /** Accessible name. Omit when the mark sits next to the visible wordmark (it is then decorative). */
  title?: string;
  /** `auto` follows the theme (teal bubble; light teal in dark mode). `paper` is for dark/ink surfaces. */
  variant?: "auto" | "paper";
};

/**
 * The Civic Voices mark: a speech bubble carrying a voice wave. Original artwork; also used for the
 * favicon (src/app/icon.svg).
 */
export function LogoMark({ className, title, variant = "auto" }: LogoMarkProps) {
  const bubble = variant === "paper" ? "fill-paper" : "fill-primary";
  const wave = variant === "paper" ? "stroke-midnight" : "stroke-primary-foreground";
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={cn("size-9 shrink-0", className)}
    >
      <path
        className={bubble}
        d="M12 4h16a9 9 0 0 1 9 9v8a9 9 0 0 1-9 9H17.5l-6.8 5.6c-.75.65-1.8.2-1.8-.75v-5.4A9 9 0 0 1 3 21v-8a9 9 0 0 1 9-9Z"
      />
      <g strokeLinecap="round" strokeWidth={3.4}>
        <path className={wave} d="M11.5 14.75v4.5" />
        <path className={wave} d="M17 10.5v13" />
        <path className="stroke-sun" d="M22.5 12.75v8.5" />
        <path className={wave} d="M28 15.5v3" />
      </g>
    </svg>
  );
}

export type LogoProps = {
  /** Link target. Default "/". Pass `null` to render without a link. */
  href?: string | null;
  /** Show the "Civic Voices" wordmark next to the mark. Default true. */
  wordmark?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: LogoMarkProps["variant"];
  className?: string;
  /** Extra classes for the wordmark text (e.g. hide it in a collapsed sidebar). */
  wordmarkClassName?: string;
};

const SIZES = {
  sm: { mark: "size-7", text: "text-base" },
  md: { mark: "size-9", text: "text-[1.2rem]" },
  lg: { mark: "size-12", text: "text-2xl" },
} as const;

/** Mark + Fraunces wordmark ("Civic *Voices*"). Links home by default. */
export function Logo({ href = "/", wordmark = true, size = "md", variant = "auto", className, wordmarkClassName }: LogoProps) {
  const s = SIZES[size];
  const content = (
    <>
      <LogoMark variant={variant} className={cn(s.mark, "transition-transform duration-300 ease-out group-hover/logo:-rotate-6")} />
      {wordmark && (
        <span className={cn("font-display leading-none font-semibold tracking-tight whitespace-nowrap", s.text, wordmarkClassName)}>
          Civic{" "}
          <span className={cn("font-medium italic", variant === "paper" ? "text-sun" : "text-primary")}>Voices</span>
        </span>
      )}
    </>
  );
  const classes = cn("group/logo inline-flex items-center gap-2.5 rounded-lg", className);

  if (href === null) {
    return (
      <span className={classes} aria-label={wordmark ? undefined : CLUB.name}>
        {content}
      </span>
    );
  }
  return (
    <Link href={href} className={classes} aria-label={wordmark ? undefined : `${CLUB.name} home`}>
      {content}
    </Link>
  );
}
