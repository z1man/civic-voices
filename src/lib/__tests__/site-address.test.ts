import { afterEach, expect, it, vi } from "vitest";
import { typedOrigin } from "../site-address";

afterEach(() => vi.unstubAllEnvs());

it("gives people the short address to type, when there is one", () => {
  const origin = "https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io";
  vi.stubEnv("NEXT_PUBLIC_SHORT_SITE_URL", "https://civicvoices.azurewebsites.net/");
  expect(typedOrigin(origin)).toBe("civicvoices.azurewebsites.net");
  vi.stubEnv("NEXT_PUBLIC_SHORT_SITE_URL", ""); // the default of the Docker image
  expect(typedOrigin("https://civicvoices.org/")).toBe("civicvoices.org");
});
