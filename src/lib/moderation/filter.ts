/**
 * Word filter + personal-info detector for user-generated content. Pure and dependency-light, so it
 * can also run in the browser for "heads up" previews — the server result is what counts.
 *
 * It is a heuristic, not a judge: flagged content goes to the moderation queue as "pending".
 */
import {
  DataSet,
  RegExpMatcher,
  TextCensor,
  asteriskCensorStrategy,
  englishDataset,
  englishRecommendedTransformers,
  pattern,
} from "obscenity";

export type TextFlag = "profanity" | "email" | "phone" | "address" | "social";

export const TEXT_FLAG_LABELS: Record<TextFlag, string> = {
  profanity: "Inappropriate language",
  email: "Email address",
  phone: "Phone number",
  address: "Street address",
  social: "Social media / messaging handle",
};

export type TextCheck = {
  /** True when nothing was flagged. */
  ok: boolean;
  /** Distinct flags, e.g. ["profanity", "phone"]. */
  flags: TextFlag[];
  /** The text with profanity starred out and personal info replaced by "[removed]". */
  censored: string;
};

const dataset = new DataSet<{ originalWord: string }>()
  .addAll(englishDataset)
  // A few extra insults kids commonly use that aren't profanity per se but are unkind.
  .addPhrase((phrase) => phrase.setMetadata({ originalWord: "kys" }).addPattern(pattern`|kys|`))
  .addPhrase((phrase) => phrase.setMetadata({ originalWord: "stfu" }).addPattern(pattern`|stfu|`));

const matcher = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });
const censor = new TextCensor().setStrategy(asteriskCensorStrategy());

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

// US/Canada style numbers (425-555-0123, (425) 555 0123, +1 425.555.0123, 4255550123) and long
// international digit runs.
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b|\+\d[\d\s.-]{8,}\d/g;

const STREET_SUFFIX =
  "street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|way|place|pl|terrace|ter|circle|cir|parkway|pkwy|highway|hwy|trail|trl|loop";
const STOP_WORDS =
  "the|a|an|on|in|at|of|to|my|your|our|his|her|their|its|and|or|for|with|by|down|up|over|from|this|that|these|those|more|less|many|much|some|all|other|is|are|was|were|be|so|very|big|little|cars|people|times|minutes|hours|days|weeks|years|miles|steps|blocks";
// "123 Main St", "4567 NE 8th Street", "12 Elm Ct." — number + up to three name words + suffix.
const ADDRESS = new RegExp(
  `\\b\\d{1,6}\\s+(?:(?:n|s|e|w|ne|nw|se|sw)\\.?\\s+)?(?:(?!(?:${STOP_WORDS})\\b)[a-z0-9][\\w'.-]*\\s+){1,3}(?:${STREET_SUFFIX})\\b\\.?`,
  "gi",
);

const SOCIAL_DOMAINS =
  "instagram\\.com|instagr\\.am|tiktok\\.com|snapchat\\.com|facebook\\.com|fb\\.com|fb\\.me|twitter\\.com|x\\.com|threads\\.net|youtube\\.com|youtu\\.be|discord\\.gg|discord\\.com|discordapp\\.com|twitch\\.tv|reddit\\.com|linkedin\\.com|wa\\.me|whatsapp\\.com|t\\.me|telegram\\.me|kik\\.me|roblox\\.com|steamcommunity\\.com|pinterest\\.com|tumblr\\.com|bsky\\.app";
const SOCIAL_URL = new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?(?:${SOCIAL_DOMAINS})\\/?[^\\s]*`, "gi");
// "add me on snap: cool_kid", "my insta is @someone", "discord: name#1234"
const SOCIAL_HANDLE =
  /\b(?:snap(?:chat)?|insta(?:gram)?|ig|tiktok|tik tok|discord|whatsapp|telegram|kik|wechat|roblox|twitter|threads)\b[^\n.!?]{0,25}?(?:[:=]|\bis\b|\bat\b)\s*@?[a-z0-9._#-]{3,}/gi;

function collectRanges(text: string, regex: RegExp): [number, number][] {
  const ranges: [number, number][] = [];
  regex.lastIndex = 0;
  for (const match of text.matchAll(regex)) {
    if (match.index !== undefined && match[0].length > 0) ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

/**
 * Check text for profanity and personal information.
 *
 * ```ts
 * const { ok, flags, censored } = checkText(body);
 * ```
 */
export function checkText(text: string): TextCheck {
  const input = text ?? "";
  const flags = new Set<TextFlag>();

  const profanity = matcher.getAllMatches(input, true);
  if (profanity.length) flags.add("profanity");
  // The asterisk strategy keeps the text length, so the PII ranges below still line up.
  let censored = profanity.length ? censor.applyTo(input, profanity) : input;

  const pii: { flag: TextFlag; ranges: [number, number][] }[] = [
    { flag: "email", ranges: collectRanges(input, EMAIL) },
    { flag: "social", ranges: [...collectRanges(input, SOCIAL_URL), ...collectRanges(input, SOCIAL_HANDLE)] },
    { flag: "phone", ranges: collectRanges(input, PHONE) },
    { flag: "address", ranges: collectRanges(input, ADDRESS) },
  ];
  const ranges: [number, number][] = [];
  for (const { flag, ranges: found } of pii) {
    if (found.length) {
      flags.add(flag);
      ranges.push(...found);
    }
  }
  if (ranges.length) {
    // Merge overlapping ranges, then replace from the end so earlier indexes stay valid.
    ranges.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const range of ranges) {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push([...range]);
    }
    for (const [start, end] of merged.reverse()) {
      censored = `${censored.slice(0, start)}[removed]${censored.slice(end)}`;
    }
  }

  return { ok: flags.size === 0, flags: [...flags], censored };
}

/** True if the text contains profanity (ignores personal info). */
export function hasProfanity(text: string): boolean {
  return matcher.hasMatch(text ?? "");
}
