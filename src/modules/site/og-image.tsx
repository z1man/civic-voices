import "server-only";
import { ImageResponse } from "next/og";
import { CLUB } from "@/config/club";
import { OG_SIZE } from "./seo";

export { OG_ALT, OG_SIZE } from "./seo";

// ImageResponse can't read CSS variables, so the light-theme brand tokens (src/app/globals.css) are mirrored here.
// (The 3D emoji are WebP, which the image renderer can't decode, so the card is fully vector.)
const C = {
  paper: "#F7F5EF",
  ink: "#10283F",
  muted: "#55657A",
  teal: "#146A6D",
  coral: "#E86C55",
  sun: "#FFC759",
  white: "#FFFFFF",
};

type FontSpec = { family: string; weight: 500 | 600; style: "normal" | "italic"; axes: string; text: string };
type LoadedFont = { name: string; data: ArrayBuffer; weight: 500 | 600; style: "normal" | "italic" };

const { schedule } = CLUB;
const TERM = schedule.termLabel.split("·")[0].trim();
const SUBLINE = `A student club at ${CLUB.school} · ${CLUB.grades.label}`;
const START = schedule.startTime.replace(/^(\d+):/, (_, h: string) => `${Number(h) % 12 || 12}:`);
// Glyph subsets requested from Google Fonts (the basic Latin set keeps the card safe if CLUB facts change).
const BASIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:·–-'";

const FONTS: FontSpec[] = [
  { family: "Fraunces", weight: 600, style: "normal", axes: "ital,opsz,wght,SOFT@0,72,600,30", text: BASIC },
  { family: "Fraunces", weight: 500, style: "italic", axes: "ital,opsz,wght,SOFT@1,72,500,30", text: "Voices voice" },
  { family: "Public Sans", weight: 500, style: "normal", axes: "wght@500", text: `${BASIC}${SUBLINE}${schedule.termLabel}` },
  { family: "Public Sans", weight: 600, style: "normal", axes: "wght@600", text: `${BASIC}${schedule.timeLabel}` },
];

/** Subset TrueType font from Google Fonts (the same source next/font uses). Null when offline — the card falls back to the default font. */
async function loadFont(spec: FontSpec): Promise<LoadedFont | null> {
  try {
    const unique = [...new Set(spec.text)].join("");
    const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(`${spec.family}:${spec.axes}`)}&text=${encodeURIComponent(unique)}`;
    const css = await (await fetch(cssUrl, { signal: AbortSignal.timeout(8000) })).text();
    const src = /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/.exec(css)?.[1];
    if (!src) return null;
    const res = await fetch(src, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return { name: spec.family, data: await res.arrayBuffer(), weight: spec.weight, style: spec.style };
  } catch {
    return null;
  }
}

let fontsPromise: Promise<LoadedFont[]> | undefined;

function loadFonts(): Promise<LoadedFont[]> {
  fontsPromise ??= Promise.all(FONTS.map(loadFont)).then((fonts) => fonts.filter((f): f is LoadedFont => f !== null));
  return fontsPromise;
}

function LogoMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <path
        fill={C.teal}
        d="M12 4h16a9 9 0 0 1 9 9v8a9 9 0 0 1-9 9H17.5l-6.8 5.6c-.75.65-1.8.2-1.8-.75v-5.4A9 9 0 0 1 3 21v-8a9 9 0 0 1 9-9Z"
      />
      <g strokeLinecap="round" strokeWidth={3.4}>
        <path stroke={C.white} d="M11.5 14.75v4.5" />
        <path stroke={C.white} d="M17 10.5v13" />
        <path stroke={C.sun} d="M22.5 12.75v8.5" />
        <path stroke={C.white} d="M28 15.5v3" />
      </g>
    </svg>
  );
}

function Bracket({ height, flip = false }: { height: number; flip?: boolean }) {
  return (
    <svg width={(height * 28) / 64} height={height} viewBox="0 0 28 64" fill="none" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path
        d="M24 5H11a6.5 6.5 0 0 0-6.5 6.5v34A6.5 6.5 0 0 0 11 52h1.5L8 59.5 18.5 52H24"
        stroke={C.coral}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The site's Open Graph / Twitter brand card (1200×630 PNG). */
export async function renderBrandCard(): Promise<ImageResponse> {
  const fonts = await loadFonts();
  const display = "Fraunces, serif";
  const sans = "'Public Sans', sans-serif";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          padding: "60px 72px",
          backgroundColor: C.paper,
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(16, 40, 63, 0.12) 1.4px, transparent 0)",
          backgroundSize: "26px 26px",
          color: C.ink,
          fontFamily: sans,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -260,
            right: -200,
            width: 700,
            height: 700,
            borderRadius: 9999,
            backgroundImage: "radial-gradient(circle, rgba(255, 199, 89, 0.5), rgba(255, 199, 89, 0) 68%)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <LogoMark size={60} />
            <div style={{ display: "flex", fontFamily: display, fontSize: 40, fontWeight: 600, letterSpacing: -0.8 }}>
              Civic
              <span style={{ fontStyle: "italic", fontWeight: 500, color: C.teal, marginLeft: 11 }}>Voices</span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              borderRadius: 24,
              backgroundColor: C.sun,
              transform: "rotate(4deg)",
              boxShadow: "0 22px 40px -14px rgba(16, 40, 63, 0.35)",
              position: "relative",
              marginTop: 36,
            }}
          >
            <div style={{ position: "absolute", left: 86, top: -12, width: 24, height: 24, borderRadius: 9999, backgroundColor: C.paper }} />
            <div style={{ position: "absolute", left: 86, bottom: -12, width: 24, height: 24, borderRadius: 9999, backgroundColor: C.paper }} />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                width: 98,
                padding: "22px 0",
                borderRight: "3px dashed rgba(16, 40, 63, 0.25)",
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: 3 }}>{schedule.weekdayLabel.slice(0, 3).toUpperCase()}</span>
              <span style={{ fontFamily: display, fontSize: 40, fontWeight: 600, lineHeight: 1.1 }}>{START}</span>
              <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: 3 }}>PM</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "18px 26px 18px 22px", gap: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: 3 }}>WEEKLY MEETINGS</span>
              <span style={{ fontFamily: display, fontSize: 30, fontWeight: 600, lineHeight: 1.15 }}>{schedule.weekdayLabel}</span>
              <span style={{ fontSize: 17, fontWeight: 600 }}>{schedule.timeLabel}</span>
              <span style={{ fontSize: 17, fontWeight: 500 }}>{TERM}</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Bracket height={196} />
          <div style={{ display: "flex", flexDirection: "column", fontFamily: display, fontWeight: 600, fontSize: 96, lineHeight: 1.02, letterSpacing: -2.5 }}>
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <span>Find your</span>
              <div style={{ display: "flex", position: "relative", marginLeft: 24 }}>
                <div style={{ position: "absolute", left: -8, right: -8, bottom: 12, height: 44, borderRadius: 10, backgroundColor: "rgba(255, 199, 89, 0.62)" }} />
                <span style={{ fontStyle: "italic", fontWeight: 500 }}>voice</span>
              </div>
              <span>.</span>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <span>Shape your</span>
              <div style={{ display: "flex", position: "relative", marginLeft: 24 }}>
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 4, height: 10, borderRadius: 4, backgroundColor: C.coral }} />
                <span>community</span>
              </div>
              <span>.</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", fontSize: 26, fontWeight: 500, color: C.muted }}>{SUBLINE}</div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
