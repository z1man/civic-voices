import { expect, it } from "vitest";
import { titleChange } from "../components/editor-address";

it("lets the address of something new follow its title until someone types their own", () => {
  const typed = titleChange({ title: "", slug: "" }, "Speak Up: Débate Night!", true);
  expect(typed.slug).toBe("speak-up-debate-night");
  expect(titleChange(typed, "Speak Up", true).slug).toBe("speak-up");
  expect(titleChange({ ...typed, slug: "debates" }, "Speak Up", true)).toEqual({ title: "Speak Up", slug: "debates" });
  // A published link has to keep working.
  expect(titleChange(typed, "Speak Up", false).slug).toBe("speak-up-debate-night");
});
