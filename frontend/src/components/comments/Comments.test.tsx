import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CommentComposer } from "./CommentComposer";
import { CommentItem } from "./CommentItem";
import * as commentsApi from "@/lib/api/comments";

vi.mock("@/lib/api/comments");
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 1000 * 60 },
      mutations: { retry: false },
    },
  });
}

function renderWithClient(ui: React.ReactElement, client = createTestQueryClient()) {
  return {
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
    client,
  };
}

describe("P5-06 CommentComposer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces character limit and warns at 1900+ chars", () => {
    renderWithClient(<CommentComposer postId="post-1" />);

    const textarea = screen.getByLabelText("Comment content");
    const submitBtn = screen.getByRole("button", { name: "Comment" });

    // Initially empty -> button disabled
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("0/2000")).toBeDefined();

    // Type 1900 characters
    const longText = "a".repeat(1900);
    fireEvent.change(textarea, { target: { value: longText } });

    const counter = screen.getByText("1900/2000");
    expect(counter).toBeDefined();
    expect(counter.className).toContain("text-danger");
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

    // Type 2001 characters -> over limit -> disabled
    const overLimitText = "a".repeat(2001);
    fireEvent.change(textarea, { target: { value: overLimitText } });
    expect(screen.getByText("2001/2000")).toBeDefined();
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("handles 429 rate limit with inline message and countdown", async () => {
    const error429 = {
      isAxiosError: true,
      response: {
        status: 429,
        headers: { "retry-after": "3" },
        data: { message: "Too many comments" },
      },
    };
    vi.mocked(commentsApi.createComment).mockRejectedValue(error429);

    renderWithClient(<CommentComposer postId="post-1" />);

    const textarea = screen.getByLabelText("Comment content");
    const submitBtn = screen.getByRole("button", { name: "Comment" });

    fireEvent.change(textarea, { target: { value: "Hello world" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/You're commenting too fast\. Wait a moment\./i)
      ).toBeDefined();
    });

    // Textarea and button should be disabled during rate limit
    expect((textarea as HTMLTextAreaElement).disabled).toBe(true);
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("calls onCancel when Escape key is pressed", () => {
    const onCancel = vi.fn();
    renderWithClient(
      <CommentComposer postId="post-1" parentCommentId="c-1" onCancel={onCancel} />
    );

    const textarea = screen.getByLabelText("Reply content");
    fireEvent.keyDown(textarea, { key: "Escape" });

    expect(onCancel).toHaveBeenCalled();
  });
});

describe("P5-06 CommentItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const baseComment = {
    id: "c-1",
    content: "Root comment text",
    authorUsername: "alice",
    createdAt: new Date().toISOString(),
    replyCount: 0,
  };

  it("renders author-only delete button only for comment author", () => {
    // Current user is alice (author)
    const { unmount } = renderWithClient(
      <CommentItem
        comment={baseComment}
        postId="post-1"
        currentUser={{ userName: "alice", role: "USER" }}
      />
    );

    expect(screen.getByRole("button", { name: "Delete comment" })).toBeDefined();
    unmount();

    // Current user is bob (not author)
    renderWithClient(
      <CommentItem
        comment={baseComment}
        postId="post-1"
        currentUser={{ userName: "bob", role: "USER" }}
      />
    );

    expect(screen.queryByRole("button", { name: "Delete comment" })).toBeNull();
  });

  it("shows delete confirmation dialog mentioning reply count when replies exist", async () => {
    const commentWithReplies = {
      ...baseComment,
      replyCount: 3,
    };

    renderWithClient(
      <CommentItem
        comment={commentWithReplies}
        postId="post-1"
        currentUser={{ userName: "alice", role: "USER" }}
      />
    );

    const deleteBtn = screen.getByRole("button", { name: "Delete comment" });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(
        screen.getByText(
          /Delete this comment and its 3 replies\? This cannot be undone\./i
        )
      ).toBeDefined();
    });
  });

  it("shows singular reply text in delete confirm when replyCount is 1", async () => {
    const commentWithOneReply = {
      ...baseComment,
      replyCount: 1,
    };

    renderWithClient(
      <CommentItem
        comment={commentWithOneReply}
        postId="post-1"
        currentUser={{ userName: "alice", role: "USER" }}
      />
    );

    const deleteBtn = screen.getByRole("button", { name: "Delete comment" });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(
        screen.getByText(
          /Delete this comment and its 1 reply\? This cannot be undone\./i
        )
      ).toBeDefined();
    });
  });

  it("caps visual nesting and renders replying to prefix for depth >= 1", () => {
    const depth2Comment = {
      id: "c-3",
      content: "Deep nested reply text",
      authorUsername: "carol",
      createdAt: new Date().toISOString(),
      replyCount: 0,
    };

    renderWithClient(
      <CommentItem
        comment={depth2Comment}
        postId="post-1"
        depth={2}
        replyingToName="bob"
      />
    );

    expect(screen.getByText("@bob")).toBeDefined();
    expect(screen.getByText("Deep nested reply text")).toBeDefined();

    // Check data attribute for depth
    const item = screen.getByTestId("comment-item");
    expect(item.getAttribute("data-depth")).toBe("2");
  });
});
