export interface FeedFiltersParam {
  q?: string;
  categories?: string[];
  state?: string;
  lat?: number;
  lon?: number;
  radiusKm?: number;
  sort?: "latest" | "top" | "relevance";
}

export const queryKeys = {
  me: ["me"] as const,
  states: ["states"] as const,
  feed: (filters?: FeedFiltersParam) => ["feed", filters ?? {}] as const,
  post: (id: string) => ["post", id] as const,
  comments: (postId: string) => ["comments", postId] as const,
  replies: (commentId: string) => ["replies", commentId] as const,
  userProfile: (userName: string) => ["user", userName] as const,
  userPosts: (userName: string) => ["userPosts", userName] as const,
};

