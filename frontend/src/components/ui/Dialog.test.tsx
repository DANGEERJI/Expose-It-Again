import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./Dialog";
import { ConfirmDialog } from "./ConfirmDialog";

describe("Dialog and ConfirmDialog components", () => {
  it("renders dialog content when open is true", () => {
    render(
      <Dialog open={true}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dialog Title</DialogTitle>
            <DialogDescription>Dialog Description</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText("Dialog Title")).toBeDefined();
    expect(screen.getByText("Dialog Description")).toBeDefined();
  });

  it("does not render dialog content when open is false", () => {
    render(
      <Dialog open={false}>
        <DialogContent>
          <DialogTitle>Hidden Title</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    expect(screen.queryByText("Hidden Title")).toBeNull();
  });

  it("calls onConfirm when confirm button is clicked in ConfirmDialog", async () => {
    const handleConfirm = vi.fn();
    const handleOpenChange = vi.fn();
    const user = userEvent.setup();

    render(
      <ConfirmDialog
        open={true}
        onOpenChange={handleOpenChange}
        title="Delete Post"
        description="Are you sure you want to delete this issue?"
        confirmLabel="Yes, Delete"
        cancelLabel="No, Cancel"
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText("Delete Post")).toBeDefined();
    const confirmBtn = screen.getByRole("button", { name: "Yes, Delete" });
    await user.click(confirmBtn);
    expect(handleConfirm).toHaveBeenCalledTimes(1);

    const cancelBtn = screen.getByRole("button", { name: "No, Cancel" });
    await user.click(cancelBtn);
    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });
});

