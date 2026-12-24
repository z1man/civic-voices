import type { MetadataRoute } from "next";
import { CLUB } from "@/config/club";

/** Web app manifest: members can add Civic Voices to a phone's home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/hub",
    name: CLUB.name,
    short_name: CLUB.name,
    description: `${CLUB.tagline} Classes, courses, events, and discussions for club members.`,
    start_url: "/hub",
    scope: "/",
    display: "standalone",
    background_color: "#F7F5EF",
    theme_color: "#F7F5EF",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Calendar", url: "/hub/calendar" },
      { name: "Classes", url: "/classes" },
      { name: "Check in", url: "/meetings/check-in" },
    ],
  };
}
