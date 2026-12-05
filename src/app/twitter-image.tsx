import { OG_ALT, OG_SIZE, renderBrandCard } from "@/modules/site/og-image";

export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

/** Same brand card for X/Twitter, so shared links get a large-image card. */
export default function Image() {
  return renderBrandCard();
}
