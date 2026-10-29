import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Input } from "./Input";

describe("Input component", () => {
  it("renders with label and helper text", () => {
    render(<Input label="Username" helperText="3-30 letters" />);
    expect(screen.getByLabelText("Username")).toBeDefined();
    expect(screen.getByText("3-30 letters")).toBeDefined();
  });

  it("handles user typing", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<Input label="Search" onChange={handleChange} />);
    const input = screen.getByLabelText("Search");
    await user.type(input, "pothole");
    expect(handleChange).toHaveBeenCalled();
    expect((input as HTMLInputElement).value).toBe("pothole");
  });

  it("renders error state with role alert and aria-invalid", () => {
    render(
      <Input
        label="Email"
        error="Invalid email address"
        helperText="We will never share your email"
      />
    );
    const input = screen.getByLabelText("Email");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const errorAlert = screen.getByRole("alert");
    expect(errorAlert.textContent).toBe("Invalid email address");
    // Helper text is superseded by error
    expect(screen.queryByText("We will never share your email")).toBeNull();
  });

  it("supports disabled state", () => {
    render(<Input label="Disabled" disabled />);
    const input = screen.getByLabelText("Disabled");
    expect(input.getAttribute("disabled")).not.toBeNull();
  });
});

