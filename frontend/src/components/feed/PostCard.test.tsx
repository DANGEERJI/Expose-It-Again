import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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

describe("PostCard component (P6-00a)", () => {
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

    // 1. Find the card's main stretched-link anchor inside the title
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
    const authorLink = screen.getByRole("link", { name: "rahul_sharma" });

    expect(mainLink.contains(upvoteBtn)).toBe(false);
    expect(mainLink.contains(shareBtn)).toBe(false);
    expect(mainLink.contains(commentsLink)).toBe(false);
    expect(mainLink.contains(authorLink)).toBe(false);
  });

  it("clicking description, badge, or blank card space triggers link click", () => {
    render(<PostCard post={mockPost} />);

    const mainLink = screen.getByRole("link", {
      name: "View issue: Broken street lights in Sector 14",
    });
    const linkClickSpy = vi.spyOn(mainLink, "click");

    // Click on description
    const desc = screen.getByText(/Streetlights have been out for two weeks/i);
    fireEvent.click(desc);
    expect(linkClickSpy).toHaveBeenCalledTimes(1);

    // Click on category badge
    const badge = screen.getByText("Roads & Infrastructure");
    fireEvent.click(badge);
    expect(linkClickSpy).toHaveBeenCalledTimes(2);

    // Click on card article element itself
    const article = screen.getByRole("article");
    fireEvent.click(article);
    expect(linkClickSpy).toHaveBeenCalledTimes(3);

    linkClickSpy.mockRestore();
  });

  it("clicking Upvote, Comments, Share, or Author does NOT trigger whole card link click", () => {
    render(<PostCard post={mockPost} />);

    const mainLink = screen.getByRole("link", {
      name: "View issue: Broken street lights in Sector 14",
    });
    const linkClickSpy = vi.spyOn(mainLink, "click");

    // Click upvote
    const upvoteBtn = screen.getByRole("button", { name: "Upvote" });
    fireEvent.click(upvoteBtn);
    expect(linkClickSpy).not.toHaveBeenCalled();

    // Click share
    const shareBtn = screen.getByRole("button", { name: "Share issue" });
    fireEvent.click(shareBtn);
    expect(linkClickSpy).not.toHaveBeenCalled();

    // Click comments link (targets #comments)
    const commentsLink = screen.getByRole("link", { name: "42 comments" });
    expect(commentsLink.getAttribute("href")).toBe("/post/test-post-123#comments");
    fireEvent.click(commentsLink);
    expect(linkClickSpy).not.toHaveBeenCalled();

    // Click author link
    const authorLink = screen.getByRole("link", { name: "rahul_sharma" });
    expect(authorLink.getAttribute("href")).toBe("/u/rahul_sharma");
    fireEvent.click(authorLink);
    expect(linkClickSpy).not.toHaveBeenCalled();

    linkClickSpy.mockRestore();
  });

  it("does not navigate when text is selected inside the card", () => {
    render(<PostCard post={mockPost} />);

    const mainLink = screen.getByRole("link", {
      name: "View issue: Broken street lights in Sector 14",
    });
    const linkClickSpy = vi.spyOn(mainLink, "click");

    // Mock active window text selection
    const originalGetSelection = window.getSelection;
    window.getSelection = vi.fn().mockReturnValue({
      toString: () => "selected text sample",
    });

    const desc = screen.getByText(/Streetlights have been out for two weeks/i);
    fireEvent.click(desc);
    expect(linkClickSpy).not.toHaveBeenCalled();

    window.getSelection = originalGetSelection;
    linkClickSpy.mockRestore();
  });

  it("has accessible focus-visible styles on article and title link", () => {
    render(<PostCard post={mockPost} />);

    const article = screen.getByRole("article");
    expect(article.className).toContain("has-[:focus-visible]:ring-2");
    expect(article.className).toContain("has-[:focus-visible]:ring-accent");

    const mainLink = screen.getByRole("link", {
      name: "View issue: Broken street lights in Sector 14",
    });
    expect(mainLink.className).toContain("after:absolute");
    expect(mainLink.className).toContain("after:inset-0");
  });

  it("formats counts >= 1000 into compact notation", () => {
    expect(formatCompactCount(1250)).toBe("1.3K");
    expect(formatCompactCount(500)).toBe("500");
    expect(formatCompactCount(1000000)).toBe("1M");
  });

  it("renders up to two category dots and +N when post has >2 categories", () => {
    const postWith3Cats: PostResponse = {
      ...mockPost,
      categories: ["EDUCATION", "CORRUPTION", "OTHER"],
    };
    render(<PostCard post={postWith3Cats} />);
    expect(screen.getByText("Education")).toBeDefined();
    expect(screen.getByText("Corruption")).toBeDefined();
    expect(screen.queryByText("Other")).toBeNull();
    expect(screen.getByText("+1")).toBeDefined();
  });

  it("renders compact variant with py-2, without share button, and accent border when highlighted", () => {
    const { rerender } = render(<PostCard post={mockPost} variant="compact" isHighlighted={false} />);
    const article = screen.getByRole("article");
    expect(article.className).toContain("py-2");
    expect(screen.queryByRole("button", { name: /share/i })).toBeNull();
    expect(article.className).not.toContain("border-l-2 border-l-accent");

    rerender(<PostCard post={mockPost} variant="compact" isHighlighted={true} />);
    expect(article.className).toContain("border-l-2 border-l-accent");
  });

  it("preserves upvote interaction without triggering card navigation", () => {
    render(<PostCard post={mockPost} />);
    const mainLink = screen.getByRole("link", {
      name: "View issue: Broken street lights in Sector 14",
    });
    const linkClickSpy = vi.spyOn(mainLink, "click");
    const upvoteBtn = screen.getByRole("button", { name: /^upvote/i });
    fireEvent.click(upvoteBtn);
    expect(linkClickSpy).not.toHaveBeenCalled();
    linkClickSpy.mockRestore();
  });

  it("applies Card v4 tokens, border radius, zero shadow, hover classes and 70ch description limit (P7B-05)", () => {
    render(<PostCard post={mockPost} />);

    const article = screen.getByRole("article");
    // Card v4: rounded-[--radius-card], bg-surface, border border-line, shadow-none
    expect(article.className).toContain("rounded-[--radius-card]");
    expect(article.className).toContain("bg-surface");
    expect(article.className).toContain("border-line");
    expect(article.className).toContain("shadow-none");

    // Hover classes
    expect(article.className).toContain("hover:bg-surface-2");
    expect(article.className).toContain("hover:border-line-strong");
    expect(article.className).toContain("hover:-translate-y-[1px]");
    expect(article.className).toContain("motion-reduce:hover:translate-y-0");

    // Description capped at 70ch
    const desc = screen.getByText(/Streetlights have been out for two weeks/i);
    expect(desc.className).toContain("max-w-[70ch]");

    // Action row hairline separator
    const actionRow = article.querySelector(".border-t.border-line\\/60");
    expect(actionRow).not.toBeNull();
  });
});
