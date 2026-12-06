import Link from "next/link";
import { formatClub } from "@/lib/time";
import type { FeedbackContext } from "../constants";
import { describeUserAgent, isLinkablePath } from "../service";

/** "What was attached" — page, screen, theme, browser and app version. */
export function ContextList({ pagePath, context, createdAt, showVersion = false }: {
  pagePath: string | null;
  context: FeedbackContext;
  createdAt: Date;
  showVersion?: boolean;
}) {
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Sent", value: formatClub(createdAt, "MMM d, yyyy · h:mm a") },
  ];
  if (pagePath) {
    rows.push({
      label: "Page",
      value: isLinkablePath(pagePath) ? (
        <Link href={pagePath} className="font-mono text-[0.8125rem] break-all text-primary underline-offset-4 hover:underline">{pagePath}</Link>
      ) : (
        <span className="font-mono text-[0.8125rem] break-all">{pagePath}</span>
      ),
    });
  }
  if (context.viewport) rows.push({ label: "Screen", value: context.viewport.replace("x", " × ") });
  if (context.theme) rows.push({ label: "Theme", value: context.theme === "dark" ? "Dark mode" : "Light mode" });
  if (context.reducedMotion) rows.push({ label: "Motion", value: "Reduced motion on" });
  if (context.userAgent) rows.push({ label: "Browser", value: <span title={context.userAgent}>{describeUserAgent(context.userAgent)}</span> });
  if (showVersion && context.appVersion) rows.push({ label: "Version", value: <code className="text-[0.8125rem]">{context.appVersion.slice(0, 7)}</code> });

  return (
    <dl className="grid gap-2.5 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0">{row.value}</dd>
        </div>
      ))}
      {!pagePath && !context.viewport && !context.userAgent && (
        <p className="text-xs text-muted-foreground">No page or device details were attached.</p>
      )}
    </dl>
  );
}
