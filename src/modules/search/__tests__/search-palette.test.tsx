import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SearchPalette } from "../components/search-palette";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const highlighted = () => document.querySelector('[cmdk-item][data-selected="true"]')?.textContent;

it("keeps the best match highlighted when a space follows the word, as phone keyboards add it", async () => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  const groups = [{ type: "events", label: "Events", results: [{ id: "e1", title: "Event planning night", href: "/hub/events/e1", emoji: "calendar" }] }];
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ groups })));
  render(<SearchPalette user={{ role: "admin", banned: false, consentStatus: "not_required" }} />);
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  const box = await screen.findByRole("combobox");

  fireEvent.change(box, { target: { value: "event" } });
  await waitFor(() => expect(highlighted()).toContain("Event planning night"));
  fireEvent.change(box, { target: { value: "event " } });
  await waitFor(() => expect(box).toHaveProperty("value", "event "));
  expect(highlighted()).toContain("Event planning night");

  // The name of an action still finds the action first.
  fireEvent.change(box, { target: { value: "new event" } });
  await waitFor(() => expect(highlighted()).toBe("New event"));
});
