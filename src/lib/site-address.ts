/**
 * The site's address for people who read and type it, for example from a printed card or the big screen: "civicvoices.org".
 * If the real one is long, `NEXT_PUBLIC_SHORT_SITE_URL` holds a short one that leads there. Links and QR codes keep the real one.
 */
export function typedOrigin(origin: string): string {
  const short = process.env.NEXT_PUBLIC_SHORT_SITE_URL?.trim();
  return (short || origin).replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}
