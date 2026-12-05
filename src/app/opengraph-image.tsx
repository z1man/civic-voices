import { OG_ALT, OG_SIZE, renderBrandCard } from "@/modules/site/og-image";

export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

/** Brand card shown when a Civic Voices link is shared (Open Graph). */
export default function Image() {
  return renderBrandCard();
}
