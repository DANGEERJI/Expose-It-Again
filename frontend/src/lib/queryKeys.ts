import { normalizeFilters, type FeedFilters } from "./filters";

export const queryKeys = {
  me: ["me"] as const,
  states: ["states"] as const,
  posts: ["posts"] as const,
  feed: (filters?: FeedFilters) => ["feed", filters ? normalizeFilters(filters) : ""] as const,
  post: (id: string) => ["post", id] as const,
  comments: (postId: string) => ["comments", postId] as const,
  replies: (commentId: string) => ["replies", commentId] as const,
  userProfile: (userName: string) => ["user", userName] as const,
  userPosts: (userName: string) => ["userPosts", userName] as const,
};
