import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { PostCard } from "./PostCard";
import { formatCompactCount } from "./UpvoteButton";
import type { PostResponse } from "@/lib/types";

// Mock QueryClient and toast
vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn().mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  }),
  useQueryClient: vi.fn().mockReturnValue({
    cancelQueries: vi.fn(),
    getQueriesData: vi.fn(),
    getQueryData: vi.fn(),
    setQueriesData: vi.fn(),
    setQueryData: vi.fn(),
  }),
}));

const mockPost: PostResponse = {
  id: "test-post-123",
  title: "Broken street lights in Sector 14",
  description: "Streetlights have been out for two weeks, causing safety issues at night.",
  latitude: 30.7333,
  longitude: 76.7794,
  state: "IN-PB",
  stateName: "Punjab",
  categories: ["INFRASTRUCTURE"],
  likes: 1250,
  commentCount: 42,
  likedByMe: false,
  authorName: "rahul_sharma",
  createdAt: new Date().toISOString(),
};

describe("PostCard component", () => {
  it("renders post title, description, author, and state badge", () => {
    render(<PostCard post={mockPost} />);

    expect(screen.getByText("Broken street lights in Sector 14")).toBeDefined();
    expect(
      screen.getByText(/Streetlights have been out for two weeks/i)
    ).toBeDefined();
    expect(screen.getByText("rahul_sharma")).toBeDefined();
    expect(screen.getByText("Punjab")).toBeDefined();
  });

  it("ensures stretched-link targets /post/id and interactive buttons are NOT inside the anchor", () => {
    render(<PostCard post={mockPost} />);

    // 1. Find the card's main stretched-link anchor
    const mainLink = screen.getByRole("link", {
      name: "View issue: Broken street lights in Sector 14",
    });
    expect(mainLink).toBeDefined();
    expect(mainLink.getAttribute("href")).toBe("/post/test-post-123");

    // 2. Main link must not contain any child buttons or links (stretched link pattern)
    expect(mainLink.querySelectorAll("button, a")).toHaveLength(0);

    // 3. Upvote, comments, and share buttons must be outside the main link anchor
    const upvoteBtn = screen.getByRole("button", { name: "Upvote" });
    const shareBtn = screen.getByRole("button", { name: "Share issue" });
    const commentsLink = screen.getByRole("link", { name: "42 comments" });

    expect(mainLink.contains(upvoteBtn)).toBe(false);
    expect(mainLink.contains(shareBtn)).toBe(false);
    expect(mainLink.contains(commentsLink)).toBe(false);
  });

  it("formats counts >= 1000 into compact notation", () => {
    expect(formatCompactCount(1250)).toBe("1.3K");
    expect(formatCompactCount(500)).toBe("500");
    expect(formatCompactCount(1000000)).toBe("1M");
  });
});
