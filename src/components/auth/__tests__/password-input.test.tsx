import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PasswordInput } from "@/components/auth/password-input";

afterEach(cleanup);

describe("<PasswordInput>", () => {
  it("toggles visibility with an accessible button", () => {
    render(
      <>
        <label htmlFor="pw">Password</label>
        <PasswordInput id="pw" name="password" defaultValue="secret phrase" />
      </>,
    );
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input.getAttribute("type")).toBe("password");

    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);

    expect(input.getAttribute("type")).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" }).getAttribute("aria-pressed")).toBe("true");
  });
});
