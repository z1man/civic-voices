/** Certificate codes: eight characters in the database, "CV-7KQ2-M9XP" everywhere people see them. Client-safe. */
import { normalizeShortCode, shortCode } from "@/lib/codes";

const CODE_PATTERN = /^[2-9A-HJKMNP-Z]{8}$/;

export const CERTIFICATE_CODE_EXAMPLE = "CV-7KQ2-M9XP";

export function newCertificateCode(): string {
  return shortCode(8);
}

export function certificateLabel(code: string): string {
  return `CV-${code.slice(0, 4)}-${code.slice(4)}`;
}

/** What someone typed or opened ("cv 7kq2-m9xp", "7KQ2M9XP") → the stored code, or null when it can't be one. */
export function parseCertificateCode(input: unknown): string | null {
  const compact = normalizeShortCode(input);
  const code = compact.length === 10 && compact.startsWith("CV") ? compact.slice(2) : compact;
  return CODE_PATTERN.test(code) ? code : null;
}

/** The public page that confirms a certificate. */
export function certificateCheckPath(code: string): string {
  return `/certificates/${certificateLabel(code)}`;
}
