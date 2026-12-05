import type { MetadataRoute } from "next";
import { absoluteUrl, membersOnlyPaths } from "@/modules/site/seo";

/** robots.txt — public pages are crawlable; the members area, admin console and APIs are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: membersOnlyPaths() },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
