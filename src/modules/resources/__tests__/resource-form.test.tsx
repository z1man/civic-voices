import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { saveClubResourceAction } from "../actions";
import { ResourceForm } from "../components/resource-form";
import { EDIT_CONFLICT } from "../constants";

vi.mock("../actions", () => ({ checkLinkAction: vi.fn(), saveClubResourceAction: vi.fn(), shareResourceAction: vi.fn(), updateResourceAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

const id = "7c1d5b0e-2f4a-4c3b-9a6d-5e8f7a6b5c41";
/** The staff page as the server renders it for one version of the resource. */
const pageWith = (version: string, title: string) => (
  <ResourceForm
    mode="staff"
    id={id}
    version={version}
    needsApproval={false}
    cancelHref="/admin/resources"
    initial={{ format: "link", kind: "article", topic: "civics", title, description: "Where city money comes from and who decides.", url: "https://example.org/budget" }}
  />
);
const title = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Title" });
const version = () => new FormData(title().form!).get("version");

it("follows someone else's change until you type, then keeps your words with the version they belong to", () => {
  const { rerender } = render(pageWith("v1", "City budgets"));
  rerender(pageWith("v2", "City and county budgets"));
  expect([title().value, version()]).toEqual(["City and county budgets", "v2"]);
  expect(screen.queryByRole("alert")).toBeNull();

  fireEvent.change(title(), { target: { value: "My better title" } });
  rerender(pageWith("v3", "Budgets"));
  expect([title().value, version()]).toEqual(["My better title", "v2"]);
  expect(screen.getByRole("alert").textContent).toBe(EDIT_CONFLICT);
});

it("builds the next save on the last one, because the staff form stays open", async () => {
  const save = vi.mocked(saveClubResourceAction);
  save.mockResolvedValueOnce({ ok: false, error: EDIT_CONFLICT });
  save.mockResolvedValueOnce({ ok: true, data: { id, status: "published", created: false, version: "v2" } });
  render(pageWith("v1", "City budgets"));
  fireEvent.change(title(), { target: { value: "My better title" } });

  fireEvent.submit(title().form!);
  await screen.findByText(EDIT_CONFLICT);
  expect([title().value, version()]).toEqual(["My better title", "v1"]);

  fireEvent.submit(title().form!);
  await waitFor(() => expect(version()).toBe("v2"));
  expect(title().value).toBe("My better title");
  expect(save.mock.calls.map(([, form]) => form.get("version"))).toEqual(["v1", "v1"]);
});
