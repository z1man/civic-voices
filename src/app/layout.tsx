import type { Metadata, Viewport } from "next";
import { Fraunces, Geist_Mono, Public_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-public-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

const description = `${CLUB.tagline} ${CLUB.name} is a student club at ${CLUB.school} (${CLUB.grades.label}) for writing, public speaking, and community engagement.`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: `${CLUB.name} — ${CLUB.tagline}`,
    template: `%s · ${CLUB.name}`,
  },
  description,
  applicationName: CLUB.name,
  openGraph: {
    type: "website",
    siteName: CLUB.name,
    locale: "en_US",
    title: CLUB.name,
    description,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5EF" },
    { media: "(prefers-color-scheme: dark)", color: "#10202D" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // Which version of the site this page is from (`askPulse`).
      data-release={process.env.APP_VERSION}
      suppressHydrationWarning
      className={cn(fraunces.variable, publicSans.variable, geistMono.variable)}
    >
      <body className="min-h-svh">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
