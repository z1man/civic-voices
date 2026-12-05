import { cn } from "@/lib/utils";

const SIZES = {
  sm: "max-w-3xl",
  md: "max-w-5xl",
  lg: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-none",
} as const;

export type ContainerProps = React.HTMLAttributes<HTMLElement> & {
  /** Max width: sm 768 · md 1024 · lg 1152 (default) · xl 1280 · full. */
  size?: keyof typeof SIZES;
  as?: "div" | "section" | "header" | "footer" | "main" | "article" | "nav";
};

/**
 * Centered page-width wrapper with responsive gutters. Use on public (site) pages.
 * Pages inside the members app and admin console are already wrapped by their shell — don't nest one.
 */
export function Container({ size = "lg", as: Comp = "div", className, ...props }: ContainerProps) {
  return <Comp className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", SIZES[size], className)} {...props} />;
}
