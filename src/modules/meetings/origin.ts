import "server-only";
import { headers } from "next/headers";

/** The site's origin for links and QR codes: `NEXT_PUBLIC_SITE_URL`, else the request host. */
export async function siteOrigin(): Promise<string> {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? "").trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to the request host
    }
  }
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host");
  if (!host) return "http://localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/** "https://civicvoices.org/" → "civicvoices.org" (for typing from a projector). */
export function displayOrigin(origin: string): string {
  return origin.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}
